import * as dotenv from "dotenv"

import { db } from "../src/lib/prisma"

// Load .env.local explicitly — this has the production DB where test orders were created
dotenv.config({ path: ".env.local" })

/**
 * Rollback script to safely delete test orders from the production database.
 *
 * Orders to delete (created during testing on 2026-03-07):
 * - Admin_2026-03-07_267402 (External, GLOG, tracking: 2603GL07RASHSZRANY)
 * - Admin_2026-03-07_178912 (External, GLOG, tracking: 2603GL07RAS83THVA4)
 * - Admin_2026-03-07_191486 (Internal, INT-8-20260307-0002)
 * - Admin_2026-03-07_653912 (Internal, INT-8-20260307-0001)
 *
 * This script will:
 * 1. Identify all related records
 * 2. Restore stock (reverse stock movements)
 * 3. Delete all related records in the correct order
 * 4. Delete the orders themselves
 */

const TEST_ORDER_NUMBERS = [
  "Admin_2026-03-07_267402",
  "Admin_2026-03-07_178912",
  "Admin_2026-03-07_191486",
  "Admin_2026-03-07_653912",
]

async function main() {
  console.log("🔍 Phase 1: Identifying test orders and related data...\n")

  // Find all test orders with full relations
  const orders = await db.order.findMany({
    where: { orderNumber: { in: TEST_ORDER_NUMBERS } },
    include: {
      orderItems: {
        include: {
          warehouseStock: true,
          barcodeScans: true,
        },
      },
      deliveryOrder: {
        include: {
          statusHistory: true,
        },
      },
      internalDelivery: {
        include: {
          statusHistory: true,
          requests: true,
        },
      },
      orderBenefit: true,
    },
  })

  if (orders.length === 0) {
    console.log("❌ No test orders found. Nothing to rollback.")
    process.exit(0)
  }

  console.log(`Found ${orders.length} test orders:`)
  const orderIds = orders.map((o) => o.id)

  for (const order of orders) {
    console.log(
      `\n  📦 ${order.orderNumber} (id: ${order.id}, status: ${order.status})`
    )
    console.log(`     Items: ${order.orderItems.length}`)
    for (const item of order.orderItems) {
      console.log(
        `       - pvaId: ${item.productVariantAssignmentId}, wsId: ${item.warehouseStockId}, qty: ${item.quantity}`
      )
      if (item.warehouseStock) {
        console.log(
          `         Current stock: qty=${item.warehouseStock.quantity}, reserved=${item.warehouseStock.reservedQuantity}`
        )
      }
      if (item.barcodeScans && item.barcodeScans.length > 0) {
        console.log(`         BarcodeScans: ${item.barcodeScans.length}`)
      }
    }
    if (order.deliveryOrder) {
      console.log(
        `     DeliveryOrder: ${order.deliveryOrder.id}, tracking: ${order.deliveryOrder.trackingNumber}`
      )
      console.log(
        `       StatusHistory: ${order.deliveryOrder.statusHistory.length} records`
      )
      console.log(
        `       BL/Labels: noteRef=${order.deliveryOrder.deliveryNoteRef}, blPdf=${order.deliveryOrder.blPdfUrl}`
      )
    }
    if (order.internalDelivery) {
      console.log(
        `     InternalDelivery: ${order.internalDelivery.id}, number: ${order.internalDelivery.deliveryNumber}`
      )
      console.log(
        `       StatusHistory: ${order.internalDelivery.statusHistory.length} records`
      )
      console.log(
        `       DeliveryRequests: ${order.internalDelivery.requests.length} records`
      )
    }
    if (order.orderBenefit) {
      console.log(
        `     Benefit: id=${order.orderBenefit.id}, amount=${order.orderBenefit.benefitAmount}, withdrawal=${order.orderBenefit.withdrawalStatus}, voided=${order.orderBenefit.isVoided}`
      )
    }
  }

  // Check stock movements
  const stockMovements = await db.stockMovement.findMany({
    where: { orderId: { in: orderIds } },
  })
  console.log(`\n  📊 StockMovements: ${stockMovements.length} records`)
  for (const sm of stockMovements) {
    console.log(
      `     orderId: ${sm.orderId}, type: ${sm.type}, pvaId: ${sm.productVariantAssignmentId}, qty: ${sm.quantity}, fromWarehouse: ${sm.fromWarehouseId}`
    )
  }

  // Check webhook logs
  const webhookLogs = await db.deliveryWebhookLog.findMany({
    where: { orderId: { in: orderIds } },
  })
  console.log(`\n  🔔 WebhookLogs: ${webhookLogs.length} records`)

  // Safety check: ensure we're only deleting today's test orders
  console.log("\n" + "=".repeat(60))
  console.log("⚠️  SAFETY CHECK: Verifying these are test orders...")
  for (const order of orders) {
    const createdDate = order.createdAt.toISOString().split("T")[0]
    if (createdDate !== "2026-03-07") {
      console.error(
        `❌ ABORT: Order ${order.orderNumber} was created on ${createdDate}, not 2026-03-07!`
      )
      process.exit(1)
    }
  }
  console.log("✅ All orders were created on 2026-03-07 — safe to proceed.")
  console.log("=".repeat(60))

  // ---- START ROLLBACK IN A TRANSACTION ----
  console.log("\n🔄 Phase 2: Executing rollback in a transaction...\n")

  await db.$transaction(
    async (tx) => {
      // Step 1: Delete OrderBenefit records
      const benefitIds = orders
        .filter((o) => o.orderBenefit)
        .map((o) => o.orderBenefit!.id)
      if (benefitIds.length > 0) {
        // Safety: check none are in a withdrawal
        for (const order of orders) {
          if (order.orderBenefit && order.orderBenefit.withdrawalId) {
            console.error(
              `❌ ABORT: Order ${order.orderNumber} benefit is linked to withdrawal ${order.orderBenefit.withdrawalId}!`
            )
            throw new Error(
              "Benefit linked to withdrawal - manual review needed"
            )
          }
        }
        const deletedBenefits = await tx.orderBenefit.deleteMany({
          where: { id: { in: benefitIds } },
        })
        console.log(
          `  ✅ Deleted ${deletedBenefits.count} OrderBenefit records`
        )
      } else {
        console.log("  ⏭️  No OrderBenefit records to delete")
      }

      // Step 2: Delete DeliveryStatusHistory + DeliveryOrder
      const deliveryOrderIds = orders
        .filter((o) => o.deliveryOrder)
        .map((o) => o.deliveryOrder!.id)
      if (deliveryOrderIds.length > 0) {
        // StatusHistory will cascade, but be explicit
        const deletedHistory = await tx.deliveryStatusHistory.deleteMany({
          where: { deliveryOrderId: { in: deliveryOrderIds } },
        })
        console.log(
          `  ✅ Deleted ${deletedHistory.count} DeliveryStatusHistory records`
        )

        const deletedDeliveryOrders = await tx.deliveryOrder.deleteMany({
          where: { id: { in: deliveryOrderIds } },
        })
        console.log(
          `  ✅ Deleted ${deletedDeliveryOrders.count} DeliveryOrder records`
        )
      } else {
        console.log("  ⏭️  No DeliveryOrder records to delete")
      }

      // Step 3: Delete InternalDelivery chain
      const internalDeliveryIds = orders
        .filter((o) => o.internalDelivery)
        .map((o) => o.internalDelivery!.id)
      if (internalDeliveryIds.length > 0) {
        // 3a: Delete DeliveryRequests first (blocks InternalDelivery deletion)
        const deletedRequests = await tx.deliveryRequest.deleteMany({
          where: { internalDeliveryId: { in: internalDeliveryIds } },
        })
        console.log(
          `  ✅ Deleted ${deletedRequests.count} DeliveryRequest records`
        )

        // 3b: Delete InternalDeliveryStatusHistory
        const deletedInternalHistory =
          await tx.internalDeliveryStatusHistory.deleteMany({
            where: { internalDeliveryId: { in: internalDeliveryIds } },
          })
        console.log(
          `  ✅ Deleted ${deletedInternalHistory.count} InternalDeliveryStatusHistory records`
        )

        // 3c: Delete InternalDelivery
        const deletedInternalDeliveries = await tx.internalDelivery.deleteMany({
          where: { id: { in: internalDeliveryIds } },
        })
        console.log(
          `  ✅ Deleted ${deletedInternalDeliveries.count} InternalDelivery records`
        )
      } else {
        console.log("  ⏭️  No InternalDelivery records to delete")
      }

      // Step 4: Restore stock from StockMovements
      if (stockMovements.length > 0) {
        console.log("\n  📦 Restoring stock from movements...")
        for (const sm of stockMovements) {
          if (sm.type === "SALE" || sm.type === "POS_SALE") {
            // SALE/POS_SALE movements have NEGATIVE quantities (e.g. -1 means 1 was deducted)
            // To restore, we subtract the negative (i.e., add back the absolute value)
            const restoreQty = Math.abs(sm.quantity)
            if (sm.fromWarehouseId && sm.productVariantAssignmentId) {
              await tx.warehouseStock.updateMany({
                where: {
                  warehouseId: sm.fromWarehouseId,
                  productVariantAssignmentId: sm.productVariantAssignmentId,
                },
                data: {
                  quantity: { increment: restoreQty },
                },
              })
              console.log(
                `     ↩️  Restored ${restoreQty} units to warehouse ${sm.fromWarehouseId} for pva ${sm.productVariantAssignmentId}`
              )
            }
          }
        }

        const deletedMovements = await tx.stockMovement.deleteMany({
          where: { orderId: { in: orderIds } },
        })
        console.log(
          `  ✅ Deleted ${deletedMovements.count} StockMovement records`
        )
      } else {
        console.log("  ⏭️  No StockMovement records to process")
      }

      // Step 5: Restore reserved quantities on WarehouseStock
      // Only if the order was still in a pre-shipment state where stock is reserved but not yet deducted
      // For IN_DELIVERY orders, the reservation was already cleared when the SALE movement happened
      for (const order of orders) {
        if (order.status === "CONFIRMED" || order.status === "PROCESSING") {
          for (const item of order.orderItems) {
            if (
              item.warehouseStockId &&
              item.warehouseStock &&
              item.warehouseStock.reservedQuantity > 0
            ) {
              const decrementBy = Math.min(
                item.quantity,
                item.warehouseStock.reservedQuantity
              )
              await tx.warehouseStock.update({
                where: { id: item.warehouseStockId },
                data: {
                  reservedQuantity: { decrement: decrementBy },
                },
              })
              console.log(
                `     ↩️  Unreserved ${item.quantity} units from warehouseStock ${item.warehouseStockId} (order ${order.orderNumber})`
              )
            }
          }
        }
      }

      // Step 6: Delete BarcodeScans linked to OrderItems
      const allOrderItemIds = orders.flatMap((o) =>
        o.orderItems.map((i) => i.id)
      )
      if (allOrderItemIds.length > 0) {
        const deletedScans = await tx.barcodeScans.deleteMany({
          where: { orderItemId: { in: allOrderItemIds } },
        })
        if (deletedScans.count > 0) {
          console.log(`  ✅ Deleted ${deletedScans.count} BarcodeScans records`)
        }
      }

      // Step 7: Nullify webhook log references
      if (webhookLogs.length > 0) {
        const updatedLogs = await tx.deliveryWebhookLog.updateMany({
          where: { orderId: { in: orderIds } },
          data: { orderId: null },
        })
        console.log(
          `  ✅ Nullified orderId on ${updatedLogs.count} DeliveryWebhookLog records`
        )
      }

      // Step 8: Delete OrderItems (cascade would handle this, but be explicit)
      const deletedItems = await tx.orderItem.deleteMany({
        where: { orderId: { in: orderIds } },
      })
      console.log(`  ✅ Deleted ${deletedItems.count} OrderItem records`)

      // Step 9: Delete the Orders themselves
      const deletedOrders = await tx.order.deleteMany({
        where: { id: { in: orderIds } },
      })
      console.log(`\n  🗑️  Deleted ${deletedOrders.count} Orders`)
    },
    {
      timeout: 30000, // 30 second timeout for the transaction
    }
  )

  console.log("\n" + "=".repeat(60))
  console.log("✅ ROLLBACK COMPLETE! All test data has been safely removed.")
  console.log("=".repeat(60))

  // Verification
  console.log("\n🔍 Phase 3: Verification...\n")
  const remainingOrders = await db.order.findMany({
    where: { orderNumber: { in: TEST_ORDER_NUMBERS } },
  })
  console.log(
    `  Orders remaining: ${remainingOrders.length} (expected: 0) ${remainingOrders.length === 0 ? "✅" : "❌"}`
  )

  // Verify stock levels make sense (no negatives)
  const allWsIds = orders.flatMap((o) =>
    o.orderItems.map((i) => i.warehouseStockId).filter(Boolean)
  ) as number[]
  if (allWsIds.length > 0) {
    const stocks = await db.warehouseStock.findMany({
      where: { id: { in: allWsIds } },
    })
    for (const stock of stocks) {
      const isOk = stock.quantity >= 0 && stock.reservedQuantity >= 0
      console.log(
        `  WarehouseStock ${stock.id}: qty=${stock.quantity}, reserved=${stock.reservedQuantity} ${isOk ? "✅" : "⚠️ NEGATIVE!"}`
      )
    }
  }

  await db.$disconnect()
}

main().catch(async (e) => {
  console.error("\n❌ ROLLBACK FAILED:", e)
  await db.$disconnect()
  process.exit(1)
})
