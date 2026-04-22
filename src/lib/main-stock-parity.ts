export type StockParityRow = {
  productVariantAssignmentId: number
  quantity: number
  reservedQuantity: number
}

export type StockParityMismatch = {
  productVariantAssignmentId: number
  issue:
    | "missing_warehouse_stock"
    | "quantity_mismatch"
    | "reserved_mismatch"
    | "extra_warehouse_stock"
  mainStockQuantity?: number
  mainStockReserved?: number
  warehouseQuantity?: number
  warehouseReserved?: number
}

export type StockParitySummary = {
  mismatches: StockParityMismatch[]
  mainTotals: {
    quantity: number
    reserved: number
  }
  warehouseTotals: {
    quantity: number
    reserved: number
  }
}

export function compareMainAndWarehouseStockParity(
  mainStocks: StockParityRow[],
  mainWarehouseStocks: StockParityRow[]
): StockParitySummary {
  const warehouseMap = new Map(
    mainWarehouseStocks.map((row) => [row.productVariantAssignmentId, row])
  )

  const mismatches: StockParityMismatch[] = []

  for (const mainRow of mainStocks) {
    const warehouseRow = warehouseMap.get(mainRow.productVariantAssignmentId)

    if (!warehouseRow) {
      mismatches.push({
        productVariantAssignmentId: mainRow.productVariantAssignmentId,
        issue: "missing_warehouse_stock",
        mainStockQuantity: mainRow.quantity,
        mainStockReserved: mainRow.reservedQuantity,
      })
      continue
    }

    if (warehouseRow.quantity !== mainRow.quantity) {
      mismatches.push({
        productVariantAssignmentId: mainRow.productVariantAssignmentId,
        issue: "quantity_mismatch",
        mainStockQuantity: mainRow.quantity,
        warehouseQuantity: warehouseRow.quantity,
        mainStockReserved: mainRow.reservedQuantity,
        warehouseReserved: warehouseRow.reservedQuantity,
      })
    }

    if (warehouseRow.reservedQuantity !== mainRow.reservedQuantity) {
      mismatches.push({
        productVariantAssignmentId: mainRow.productVariantAssignmentId,
        issue: "reserved_mismatch",
        mainStockQuantity: mainRow.quantity,
        warehouseQuantity: warehouseRow.quantity,
        mainStockReserved: mainRow.reservedQuantity,
        warehouseReserved: warehouseRow.reservedQuantity,
      })
    }
  }

  const mainStockSet = new Set(
    mainStocks.map((row) => row.productVariantAssignmentId)
  )
  for (const row of mainWarehouseStocks) {
    if (!mainStockSet.has(row.productVariantAssignmentId)) {
      mismatches.push({
        productVariantAssignmentId: row.productVariantAssignmentId,
        issue: "extra_warehouse_stock",
        warehouseQuantity: row.quantity,
        warehouseReserved: row.reservedQuantity,
      })
    }
  }

  const mainTotals = mainStocks.reduce(
    (acc, row) => {
      acc.quantity += row.quantity
      acc.reserved += row.reservedQuantity
      return acc
    },
    { quantity: 0, reserved: 0 }
  )

  const warehouseTotals = mainWarehouseStocks.reduce(
    (acc, row) => {
      acc.quantity += row.quantity
      acc.reserved += row.reservedQuantity
      return acc
    },
    { quantity: 0, reserved: 0 }
  )

  return {
    mismatches,
    mainTotals,
    warehouseTotals,
  }
}
