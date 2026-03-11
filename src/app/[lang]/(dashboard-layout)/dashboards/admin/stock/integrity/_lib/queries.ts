"use server"

import { unstable_cache } from "next/cache"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

export interface StockDiscrepancy {
  productVariantAssignmentId: number
  warehouseStockId: number
  productId: number
  productName: string
  productCode: string
  variantName: string
  variantSku: string | null
  currentQuantity: number
  currentReserved: number
  expectedQuantity: number
  expectedReserved: number
  totalTransferred: number
  totalSoldViaOrders: number
  totalPOSSales: number
  totalReturned: number
  quantityDiscrepancy: number
  reservedDiscrepancy: number
}

export interface StockIntegrityReport {
  warehouseId: number
  warehouseName: string
  warehouseCity: string | null
  totalVariantsChecked: number
  discrepanciesFound: number
  discrepancies: StockDiscrepancy[]
  generatedAt: Date
}

export interface WarehouseOption {
  id: number
  name: string
  city: string | null
}

/**
 * Get all active warehouses for the dropdown selector
 */
export async function getWarehouseOptions(): Promise<WarehouseOption[]> {
  await requirePermission("stock:view")

  return await unstable_cache(
    async () => {
      const warehouses = await db.warehouse.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          city: true,
        },
        orderBy: { name: "asc" },
      })
      return warehouses
    },
    ["warehouse-options"],
    {
      revalidate: 300,
      tags: ["warehouses"],
    }
  )()
}

/**
 * Verify stock integrity for a specific warehouse
 * This compares the actual warehouse stock with calculated expected values
 */
export async function verifyStockIntegrity(
  warehouseId: number
): Promise<StockIntegrityReport> {
  await requirePermission("stock:view")

  // Get warehouse info
  const warehouse = await db.warehouse.findUnique({
    where: { id: warehouseId },
    select: { id: true, name: true, city: true },
  })

  if (!warehouse) {
    throw new Error(`Warehouse with ID ${warehouseId} not found`)
  }

  // Get all warehouse stocks for this warehouse
  const warehouseStocks = await db.warehouseStock.findMany({
    where: { warehouseId },
    include: {
      productVariantAssignment: {
        include: {
          product: { select: { id: true, name: true, code: true } },
          productVariant: { select: { name: true, sku: true } },
        },
      },
    },
  })

  // Get all PVA IDs for this warehouse
  const pvaIds = warehouseStocks.map((ws) => ws.productVariantAssignmentId)

  if (pvaIds.length === 0) {
    return {
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      warehouseCity: warehouse.city,
      totalVariantsChecked: 0,
      discrepanciesFound: 0,
      discrepancies: [],
      generatedAt: new Date(),
    }
  }

  // Batch load all data in parallel
  const [
    allTransfers,
    allSoldItems,
    allPOSSales,
    allReturnedItems,
    allPOSReturns,
    allNotConfirmedItems,
  ] = await Promise.all([
    // Transfers TO this warehouse
    db.stockMovement.findMany({
      where: {
        productVariantAssignmentId: { in: pvaIds },
        type: "TRANSFER",
        toWarehouseId: warehouseId,
      },
      select: { productVariantAssignmentId: true, quantity: true },
    }),
    // Sold via orders (confirmed states)
    db.orderItem.findMany({
      where: {
        productVariantAssignmentId: { in: pvaIds },
        warehouseStock: { warehouseId },
        order: {
          status: {
            in: ["CONFIRMED", "PROCESSING", "IN_DELIVERY", "COMPLETED"],
          },
        },
      },
      select: { productVariantAssignmentId: true, quantity: true },
    }),
    // POS sales (completed)
    db.pOSSaleItem.findMany({
      where: {
        productVariantAssignmentId: { in: pvaIds },
        warehouseStock: { warehouseId },
        sale: { status: "COMPLETED" },
      },
      select: { productVariantAssignmentId: true, quantity: true },
    }),
    // Returned orders
    db.orderItem.findMany({
      where: {
        productVariantAssignmentId: { in: pvaIds },
        warehouseStock: { warehouseId },
        order: { status: "RETURNED" },
      },
      select: { productVariantAssignmentId: true, quantity: true },
    }),
    // POS returns
    db.pOSSaleItem.findMany({
      where: {
        productVariantAssignmentId: { in: pvaIds },
        warehouseStock: { warehouseId },
        sale: { status: "RETURNED" },
      },
      select: { productVariantAssignmentId: true, quantity: true },
    }),
    // NOT_CONFIRMED orders (for reserved quantity check)
    db.orderItem.findMany({
      where: {
        productVariantAssignmentId: { in: pvaIds },
        warehouseStock: { warehouseId },
        order: { status: "NOT_CONFIRMED" },
      },
      select: { productVariantAssignmentId: true, quantity: true },
    }),
  ])

  // Helper to sum quantities by PVA ID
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

  // Calculate discrepancies
  const discrepancies: StockDiscrepancy[] = []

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
    const expectedReserved = notConfirmedByPva.get(pvaId) || 0

    // Expected quantity = transferred - sold - POS + returns
    const expectedQuantity =
      totalTransferred - totalSoldViaOrders - totalPOSSales + totalReturned

    const quantityDiscrepancy = ws.quantity - expectedQuantity
    const reservedDiscrepancy = ws.reservedQuantity - expectedReserved

    // Only include items with discrepancies
    if (quantityDiscrepancy !== 0 || reservedDiscrepancy !== 0) {
      discrepancies.push({
        productVariantAssignmentId: pvaId,
        warehouseStockId: ws.id,
        productId: product.id,
        productName: product.name,
        productCode: product.code,
        variantName: variant.name,
        variantSku: variant.sku,
        currentQuantity: ws.quantity,
        currentReserved: ws.reservedQuantity,
        expectedQuantity,
        expectedReserved,
        totalTransferred,
        totalSoldViaOrders,
        totalPOSSales,
        totalReturned,
        quantityDiscrepancy,
        reservedDiscrepancy,
      })
    }
  }

  // Sort by product name for easier reading
  discrepancies.sort((a, b) => a.productName.localeCompare(b.productName))

  return {
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    warehouseCity: warehouse.city,
    totalVariantsChecked: warehouseStocks.length,
    discrepanciesFound: discrepancies.length,
    discrepancies,
    generatedAt: new Date(),
  }
}
