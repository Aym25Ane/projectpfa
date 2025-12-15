export interface HoldQuantityLike {
  warehouseStockId: number
  quantity: number
}

export function aggregateHoldQuantities(items: HoldQuantityLike[]) {
  const lookup = new Map<number, number>()

  for (const item of items) {
    const safeQuantity = item.quantity > 0 ? item.quantity : 0
    lookup.set(
      item.warehouseStockId,
      (lookup.get(item.warehouseStockId) ?? 0) + safeQuantity
    )
  }

  return lookup
}

export function computeHoldAvailability(params: {
  stockQuantity: number
  stockReserved: number
  holdQuantity: number
}) {
  const available =
    params.stockQuantity - params.stockReserved + params.holdQuantity
  return Math.max(params.holdQuantity, available)
}
