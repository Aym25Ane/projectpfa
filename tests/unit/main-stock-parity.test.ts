import { describe, expect, it } from "vitest"

import type { StockParityRow } from "@/lib/main-stock-parity"

import { compareMainAndWarehouseStockParity } from "@/lib/main-stock-parity"

describe("compareMainAndWarehouseStockParity", () => {
  it("returns empty mismatches when rows are identical", () => {
    const mainStocks: StockParityRow[] = [
      { productVariantAssignmentId: 1, quantity: 10, reservedQuantity: 2 },
      { productVariantAssignmentId: 2, quantity: 5, reservedQuantity: 0 },
    ]
    const warehouseStocks: StockParityRow[] = [
      { productVariantAssignmentId: 1, quantity: 10, reservedQuantity: 2 },
      { productVariantAssignmentId: 2, quantity: 5, reservedQuantity: 0 },
    ]

    const summary = compareMainAndWarehouseStockParity(
      mainStocks,
      warehouseStocks
    )

    expect(summary.mismatches).toEqual([])
    expect(summary.mainTotals).toEqual({ quantity: 15, reserved: 2 })
    expect(summary.warehouseTotals).toEqual({ quantity: 15, reserved: 2 })
  })

  it("detects quantity and reserved mismatches", () => {
    const mainStocks: StockParityRow[] = [
      { productVariantAssignmentId: 10, quantity: 20, reservedQuantity: 5 },
    ]
    const warehouseStocks: StockParityRow[] = [
      { productVariantAssignmentId: 10, quantity: 18, reservedQuantity: 4 },
    ]

    const summary = compareMainAndWarehouseStockParity(
      mainStocks,
      warehouseStocks
    )

    expect(summary.mismatches).toHaveLength(2)
    expect(summary.mismatches.map((mismatch) => mismatch.issue).sort()).toEqual(
      ["quantity_mismatch", "reserved_mismatch"]
    )
  })

  it("detects missing and extra warehouse rows", () => {
    const mainStocks: StockParityRow[] = [
      { productVariantAssignmentId: 1, quantity: 8, reservedQuantity: 0 },
    ]
    const warehouseStocks: StockParityRow[] = [
      { productVariantAssignmentId: 2, quantity: 3, reservedQuantity: 0 },
    ]

    const summary = compareMainAndWarehouseStockParity(
      mainStocks,
      warehouseStocks
    )

    expect(summary.mismatches.map((mismatch) => mismatch.issue).sort()).toEqual(
      ["extra_warehouse_stock", "missing_warehouse_stock"]
    )
  })
})
