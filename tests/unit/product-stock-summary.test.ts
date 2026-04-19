import { describe, expect, it } from "vitest"

function computeWarehouseAggregate(
  assignments: Array<{
    warehouseStocks: Array<{
      quantity: number
      reservedQuantity: number | null
    }>
  }>
) {
  let totalStock = 0
  let reservedStock = 0

  for (const assignment of assignments) {
    for (const stock of assignment.warehouseStocks) {
      totalStock += stock.quantity
      reservedStock += stock.reservedQuantity ?? 0
    }
  }

  return {
    totalStock,
    reservedStock,
    availableStock: Math.max(totalStock - reservedStock, 0),
  }
}

describe("warehouse-only stock aggregation", () => {
  it("aggregates quantity and reserved across all warehouse rows", () => {
    const summary = computeWarehouseAggregate([
      {
        warehouseStocks: [
          { quantity: 10, reservedQuantity: 3 },
          { quantity: 4, reservedQuantity: 0 },
        ],
      },
      {
        warehouseStocks: [{ quantity: 7, reservedQuantity: 2 }],
      },
    ])

    expect(summary).toEqual({
      totalStock: 21,
      reservedStock: 5,
      availableStock: 16,
    })
  })

  it("clamps available stock at zero", () => {
    const summary = computeWarehouseAggregate([
      {
        warehouseStocks: [{ quantity: 2, reservedQuantity: 10 }],
      },
    ])

    expect(summary).toEqual({
      totalStock: 2,
      reservedStock: 10,
      availableStock: 0,
    })
  })
})
