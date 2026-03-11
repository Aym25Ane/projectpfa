/**
 * Stock Integrity Verification Script (Optimized)
 *
 * This script verifies that the stock management system is working correctly by checking:
 *
 * 1. For each ProductVariantAssignment in a specific warehouse:
 *    - Total Transferred = Current WarehouseStock.quantity + Total Sold/Used
 *
 * 2. ReservedQuantity Check:
 *    - WarehouseStock.reservedQuantity = SUM(quantity from NOT_CONFIRMED orders)
 *
 * Formula:
 * ========
 * Stock Transferred (from StockMovements type=TRANSFER to warehouseId)
 *   = Current WarehouseStock.quantity
 *   + Sold via Orders (CONFIRMED, PROCESSING, IN_DELIVERY, COMPLETED)
 *   + POS Sales (COMPLETED)
 *   - Returns (RETURNED orders, POS_RETURN)
 *
 * Run with: pnpm tsx -r dotenv/config scripts/verify-stock-integrity.ts
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createPrismaClient } = require("./utils/create-prisma-client")

const db = createPrismaClient()

// Configuration - Set your warehouse ID here
const TARGET_WAREHOUSE_ID = 7 // zouagha warehouse

interface VariantStockData {
  productVariantAssignmentId: number
  productId: number
  productName: string
  variantName: string
  productCode: string
  currentQuantity: number
  currentReserved: number
  totalTransferred: number
  totalSoldViaOrders: number
  totalPOSSales: number
  totalReturned: number
  calculatedReserved: number
  quantityDiscrepancy: number
  reservedDiscrepancy: number
  hasIssue: boolean
}

async function main() {
  console.log("=".repeat(80))
  console.log("STOCK INTEGRITY VERIFICATION (Optimized)")
  console.log("=".repeat(80))
  console.log(`Target Warehouse ID: ${TARGET_WAREHOUSE_ID}`)
  console.log(`Run Date: ${new Date().toISOString()}\n`)

  // Step 1: Get warehouse info
  const warehouse = await db.warehouse.findUnique({
    where: { id: TARGET_WAREHOUSE_ID },
    select: { id: true, name: true, city: true },
  })

  if (!warehouse) {
    console.error(`Warehouse with ID ${TARGET_WAREHOUSE_ID} not found!`)
    process.exit(1)
  }

  console.log(`Warehouse: ${warehouse.name} (${warehouse.city})\n`)

  // Step 2: Get all warehouse stocks for this warehouse
  console.log("Loading warehouse stocks...")
  const warehouseStocks = await db.warehouseStock.findMany({
    where: { warehouseId: TARGET_WAREHOUSE_ID },
    include: {
      productVariantAssignment: {
        include: {
          product: { select: { id: true, name: true, code: true } },
          productVariant: { select: { name: true, sku: true } },
        },
      },
    },
  })

  console.log(`Found ${warehouseStocks.length} product variants in warehouse\n`)

  // Get all PVA IDs for this warehouse
  const pvaIds = warehouseStocks.map(
    (ws: { productVariantAssignmentId: number }) =>
      ws.productVariantAssignmentId
  )
  const wsIdToPvaId = new Map(
    warehouseStocks.map(
      (ws: { id: number; productVariantAssignmentId: number }) => [
        ws.id,
        ws.productVariantAssignmentId,
      ]
    )
  )

  // Step 3: Batch load all data
  console.log("Loading transfers...")
  const allTransfers = await db.stockMovement.findMany({
    where: {
      productVariantAssignmentId: { in: pvaIds },
      type: "TRANSFER",
      toWarehouseId: TARGET_WAREHOUSE_ID,
    },
    select: { productVariantAssignmentId: true, quantity: true },
  })

  console.log("Loading sold orders...")
  const allSoldItems = await db.orderItem.findMany({
    where: {
      productVariantAssignmentId: { in: pvaIds },
      warehouseStock: { warehouseId: TARGET_WAREHOUSE_ID },
      order: {
        status: { in: ["CONFIRMED", "PROCESSING", "IN_DELIVERY", "COMPLETED"] },
      },
    },
    select: { productVariantAssignmentId: true, quantity: true },
  })

  console.log("Loading POS sales...")
  const allPOSSales = await db.pOSSaleItem.findMany({
    where: {
      productVariantAssignmentId: { in: pvaIds },
      warehouseStock: { warehouseId: TARGET_WAREHOUSE_ID },
      sale: { status: "COMPLETED" },
    },
    select: { productVariantAssignmentId: true, quantity: true },
  })

  console.log("Loading returned orders...")
  const allReturnedItems = await db.orderItem.findMany({
    where: {
      productVariantAssignmentId: { in: pvaIds },
      warehouseStock: { warehouseId: TARGET_WAREHOUSE_ID },
      order: { status: "RETURNED" },
    },
    select: { productVariantAssignmentId: true, quantity: true },
  })

  console.log("Loading POS returns...")
  const allPOSReturns = await db.pOSSaleItem.findMany({
    where: {
      productVariantAssignmentId: { in: pvaIds },
      warehouseStock: { warehouseId: TARGET_WAREHOUSE_ID },
      sale: { status: "RETURNED" },
    },
    select: { productVariantAssignmentId: true, quantity: true },
  })

  console.log("Loading NOT_CONFIRMED orders...")
  const allNotConfirmedItems = await db.orderItem.findMany({
    where: {
      productVariantAssignmentId: { in: pvaIds },
      warehouseStock: { warehouseId: TARGET_WAREHOUSE_ID },
      order: { status: "NOT_CONFIRMED" },
    },
    select: { productVariantAssignmentId: true, quantity: true },
  })

  // Step 4: Aggregate data by PVA ID
  console.log("Processing data...\n")

  const sumByPva = (
    items: Array<{ productVariantAssignmentId: number; quantity: number }>
  ) => {
    const map = new Map<number, number>()
    for (const item of items) {
      map.set(
        item.productVariantAssignmentId,
        (map.get(item.productVariantAssignmentId) || 0) + item.quantity
      )
    }
    return map
  }

  const transfersByPva = sumByPva(allTransfers)
  const soldByPva = sumByPva(allSoldItems)
  const posSalesByPva = sumByPva(allPOSSales)
  const returnedByPva = sumByPva(allReturnedItems)
  const posReturnsByPva = sumByPva(allPOSReturns)
  const notConfirmedByPva = sumByPva(allNotConfirmedItems)

  // Step 5: Calculate discrepancies
  const results: VariantStockData[] = []
  let issuesFound = 0

  for (const ws of warehouseStocks) {
    const pvaId = ws.productVariantAssignmentId
    const product = ws.productVariantAssignment.product
    const variant = ws.productVariantAssignment.productVariant

    const totalTransferred = transfersByPva.get(pvaId) || 0
    const totalSoldViaOrders = soldByPva.get(pvaId) || 0
    const totalPOSSales = posSalesByPva.get(pvaId) || 0
    const totalReturnedOrders = returnedByPva.get(pvaId) || 0
    const totalPOSReturns = posReturnsByPva.get(pvaId) || 0
    const totalReturned = totalReturnedOrders + totalPOSReturns
    const calculatedReserved = notConfirmedByPva.get(pvaId) || 0

    const expectedQuantity =
      totalTransferred - totalSoldViaOrders - totalPOSSales + totalReturned
    const quantityDiscrepancy = ws.quantity - expectedQuantity
    const reservedDiscrepancy = ws.reservedQuantity - calculatedReserved

    const hasIssue = quantityDiscrepancy !== 0 || reservedDiscrepancy !== 0

    if (hasIssue) issuesFound++

    results.push({
      productVariantAssignmentId: pvaId,
      productId: product.id,
      productName: product.name,
      variantName: variant.name,
      productCode: product.code,
      currentQuantity: ws.quantity,
      currentReserved: ws.reservedQuantity,
      totalTransferred,
      totalSoldViaOrders,
      totalPOSSales,
      totalReturned,
      calculatedReserved,
      quantityDiscrepancy,
      reservedDiscrepancy,
      hasIssue,
    })
  }

  // Step 6: Print results
  console.log("-".repeat(80))
  console.log("SUMMARY")
  console.log("-".repeat(80))
  console.log(`Total Variants Checked: ${results.length}`)
  console.log(`Issues Found: ${issuesFound}`)
  console.log()

  if (issuesFound > 0) {
    console.log("=".repeat(80))
    console.log("DISCREPANCIES FOUND")
    console.log("=".repeat(80))

    const issues = results.filter((r) => r.hasIssue)

    for (const item of issues) {
      console.log(
        `\n[ISSUE] Product: ${item.productName} (${item.productCode})`
      )
      console.log(`        Variant: ${item.variantName}`)
      console.log(`        PVA ID: ${item.productVariantAssignmentId}`)
      console.log()
      console.log(`        --- QUANTITY ANALYSIS ---`)
      console.log(
        `        Total Transferred to Warehouse:    ${item.totalTransferred}`
      )
      console.log(
        `        - Sold via Orders:                 ${item.totalSoldViaOrders}`
      )
      console.log(
        `        - POS Sales:                       ${item.totalPOSSales}`
      )
      console.log(
        `        + Returns:                         ${item.totalReturned}`
      )
      console.log(`        ──────────────────────────────────`)
      const expected =
        item.totalTransferred -
        item.totalSoldViaOrders -
        item.totalPOSSales +
        item.totalReturned
      console.log(`        Expected Current Quantity:         ${expected}`)
      console.log(
        `        Actual Current Quantity:           ${item.currentQuantity}`
      )
      console.log(
        `        DISCREPANCY:                       ${item.quantityDiscrepancy > 0 ? "+" : ""}${item.quantityDiscrepancy}`
      )
      console.log()
      console.log(`        --- RESERVED ANALYSIS ---`)
      console.log(
        `        Expected Reserved (NOT_CONFIRMED): ${item.calculatedReserved}`
      )
      console.log(
        `        Actual Reserved:                   ${item.currentReserved}`
      )
      console.log(
        `        DISCREPANCY:                       ${item.reservedDiscrepancy > 0 ? "+" : ""}${item.reservedDiscrepancy}`
      )
    }
  } else {
    console.log("=".repeat(80))
    console.log("ALL STOCK RECORDS ARE CONSISTENT!")
    console.log("=".repeat(80))
    console.log()
    console.log("The software is correctly tracking:")
    console.log("- Stock transfers from main stock to warehouse")
    console.log("- Sales via online orders (deducted from quantity)")
    console.log("- POS sales (deducted from quantity)")
    console.log("- Reserved quantities for NOT_CONFIRMED orders")
    console.log()
    console.log(
      "If there are physical stock discrepancies, they are likely due to:"
    )
    console.log("- Manual counting errors")
    console.log("- Items taken without recording (theft, damage, samples)")
    console.log("- Incorrect physical counts during transfer")
  }

  // Step 7: Print detailed report (only items with issues or all if requested)
  console.log()
  console.log("=".repeat(80))
  console.log("DETAILED REPORT (ALL ITEMS)")
  console.log("=".repeat(80))

  results.sort((a, b) => a.productName.localeCompare(b.productName))

  console.log()
  console.log(
    `${"Product".padEnd(30)} | ${"Variant".padEnd(20)} | ${"Trans".padStart(6)} | ${"Sold".padStart(5)} | ${"POS".padStart(5)} | ${"Curr".padStart(5)} | ${"Res".padStart(4)} | ${"ExpRes".padStart(6)} | Status`
  )
  console.log("-".repeat(120))

  for (const item of results) {
    const productName =
      item.productName.length > 28
        ? item.productName.substring(0, 25) + "..."
        : item.productName.padEnd(30)
    const variantName =
      item.variantName.length > 18
        ? item.variantName.substring(0, 15) + "..."
        : item.variantName.padEnd(20)
    const status = item.hasIssue ? "MISMATCH" : "OK"

    console.log(
      `${productName} | ${variantName} | ${String(item.totalTransferred).padStart(6)} | ${String(item.totalSoldViaOrders).padStart(5)} | ${String(item.totalPOSSales).padStart(5)} | ${String(item.currentQuantity).padStart(5)} | ${String(item.currentReserved).padStart(4)} | ${String(item.calculatedReserved).padStart(6)} | ${status}`
    )
  }

  console.log()
  console.log("Legend:")
  console.log("  Trans  = Total transferred to warehouse")
  console.log("  Sold   = Total sold via online orders (CONFIRMED+)")
  console.log("  POS    = Total POS sales")
  console.log("  Curr   = Current warehouse quantity")
  console.log("  Res    = Current reserved quantity")
  console.log("  ExpRes = Expected reserved (from NOT_CONFIRMED orders)")

  await db.$disconnect()
}

main().catch(async (e: Error) => {
  console.error("Script failed:", e)
  await db.$disconnect()
  process.exit(1)
})
