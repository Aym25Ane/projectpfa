type TransferWarehouseLite = {
  id: number
  name: string
  city?: string | null
} | null

type PurchaseTransferMovementLite = {
  quantity: number
  createdAt: Date | string
  toWarehouse: TransferWarehouseLite
}

type PurchaseLineLite = {
  id: number
  quantity: number
  stockMovements: PurchaseTransferMovementLite[]
  productVariantAssignment?: {
    id: number
  } | null
}

type PurchaseBatchLite = {
  purchases: PurchaseLineLite[]
}

export function getPurchaseTransferMovement(purchase: PurchaseLineLite) {
  return purchase.stockMovements[0] ?? null
}

export function isPurchaseTransferred(purchase: PurchaseLineLite) {
  return getPurchaseTransferMovement(purchase) !== null
}

export function isPurchaseBatchTransferred(batch: PurchaseBatchLite) {
  return (
    batch.purchases.length > 0 && batch.purchases.every(isPurchaseTransferred)
  )
}

export function computePurchaseRemainingQuantity(
  quantity: number,
  transferQuantities: number[]
) {
  const transferred = transferQuantities.reduce((sum, value) => sum + value, 0)
  return Math.max(quantity - transferred, 0)
}

export function buildPurchaseBatchTransferPayload(batch: PurchaseBatchLite) {
  const itemsMap = new Map<number, number>()
  const purchaseLinks: Array<{
    purchaseId: number
    variantAssignmentId: number
    quantity: number
  }> = []

  for (const purchase of batch.purchases) {
    const variantAssignmentId = purchase.productVariantAssignment?.id
    if (!variantAssignmentId) {
      throw new Error(`Missing variant assignment for purchase ${purchase.id}`)
    }

    itemsMap.set(
      variantAssignmentId,
      (itemsMap.get(variantAssignmentId) ?? 0) + purchase.quantity
    )

    purchaseLinks.push({
      purchaseId: purchase.id,
      variantAssignmentId,
      quantity: purchase.quantity,
    })
  }

  return {
    items: Array.from(itemsMap.entries()).map(
      ([variantAssignmentId, quantity]) => ({
        variantAssignmentId,
        quantity,
      })
    ),
    purchaseLinks,
  }
}
