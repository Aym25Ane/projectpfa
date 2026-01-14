// scripts/debug-delivery-orders.js
// Run with: node scripts/debug-delivery-orders.js

require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")
const prisma = createPrismaClient()

async function debug() {
  try {
    // Get the delivery personnel
    const personnel = await prisma.deliveryPersonnel.findFirst({
      include: { warehouse: true, user: { select: { email: true } } },
    })

    console.log("=== DELIVERY PERSONNEL ===")
    console.log("Personnel ID:", personnel?.id)
    console.log("User Email:", personnel?.user?.email)
    console.log("Warehouse ID:", personnel?.warehouseId)
    console.log("Warehouse Name:", personnel?.warehouse?.name)
    console.log("Warehouse City:", personnel?.warehouse?.city)

    // Get confirmed/processing orders
    const orders = await prisma.order.findMany({
      where: {
        status: { in: ["CONFIRMED", "PROCESSING"] },
      },
      include: {
        deliveryFee: true,
        internalDelivery: true,
        deliveryOrder: true,
      },
    })

    console.log("")
    console.log("=== CONFIRMED/PROCESSING ORDERS ===")
    console.log("Total orders:", orders.length)

    for (const order of orders) {
      console.log("")
      console.log("--- Order", order.orderNumber, "---")
      console.log("  Status:", order.status)
      console.log("  Fulfillment Warehouse ID:", order.fulfillmentWarehouseId)
      console.log("  DeliveryFee City:", order.deliveryFee.city)
      console.log("  DeliveryFee Warehouse ID:", order.deliveryFee.warehouseId)
      console.log("  Has Internal Delivery:", !!order.internalDelivery)
      console.log("  Has Delivery Order:", !!order.deliveryOrder)

      // Check if matches
      const matchesWarehouse =
        order.fulfillmentWarehouseId === personnel?.warehouseId
      const matchesCity = order.deliveryFee.city === personnel?.warehouse?.city
      console.log("  ✓ Matches Personnel Warehouse:", matchesWarehouse)
      console.log("  ✓ Matches Personnel City:", matchesCity)
    }

    // Now simulate the actual query
    console.log("")
    console.log(
      "=== SIMULATING getAvailableOrders QUERY (FIXED - warehouseId) ==="
    )

    if (personnel) {
      const availableOrders = await prisma.order.findMany({
        where: {
          status: { in: ["CONFIRMED", "PROCESSING"] },
          internalDelivery: null,
          deliveryOrder: null,
          fulfillmentWarehouseId: personnel.warehouseId,
          deliveryFee: {
            warehouseId: personnel.warehouseId,
          },
        },
      })

      console.log("Available orders found:", availableOrders.length)
      availableOrders.forEach((o) =>
        console.log("  -", o.orderNumber, "(" + o.status + ")")
      )
    }
  } catch (error) {
    console.error("Error:", error)
  } finally {
    await prisma.$disconnect()
  }
}

debug()
