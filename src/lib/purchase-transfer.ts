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
  remainingQuantity?: number
  stockMovements?: PurchaseTransferMovementLite[]
  productVariantAssignment?: {
    id?: number
  } | null
}

type PurchaseBatchLite = {
  purchases: PurchaseLineLite[]
}

type PurchaseTransferSelection = {
  purchaseId: number
  quantity: number
}

export function computePurchaseRemainingQuantity(
  quantity: number,
  transferQuantities: number[]
) {
  const transferred = transferQuantities.reduce((sum, value) => sum + value, 0)
  return Math.max(quantity - transferred, 0)
}

export function getPurchaseRemainingQuantity(purchase: PurchaseLineLite) {
  if (typeof purchase.remainingQuantity === "number") {
    return Math.max(purchase.remainingQuantity, 0)
  }

  return computePurchaseRemainingQuantity(
    purchase.quantity,
    (purchase.stockMovements ?? []).map((movement) => movement.quantity)
  )
}

export function getPurchaseTransferredQuantity(purchase: PurchaseLineLite) {
  return Math.max(purchase.quantity - getPurchaseRemainingQuantity(purchase), 0)
}

export function getPurchaseTransferMovement(purchase: PurchaseLineLite) {
  return [...(purchase.stockMovements ?? [])].sort(
    (left, right) =>
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  )[0] ?? null
}

export function getPurchaseTransferWarehouses(purchase: PurchaseLineLite) {
  const warehouses = new Map<number, NonNullable<TransferWarehouseLite>>()

  for (const movement of purchase.stockMovements ?? []) {
    if (movement.toWarehouse) {
      warehouses.set(movement.toWarehouse.id, movement.toWarehouse)
    }
  }

  return Array.from(warehouses.values())
}

export function isPurchaseTransferred(purchase: PurchaseLineLite) {
  return getPurchaseTransferredQuantity(purchase) > 0
}

export function isPurchaseFullyTransferred(purchase: PurchaseLineLite) {
  return getPurchaseRemainingQuantity(purchase) === 0
}

export function isPurchasePartiallyTransferred(purchase: PurchaseLineLite) {
  return isPurchaseTransferred(purchase) && !isPurchaseFullyTransferred(purchase)
}

export function isPurchaseBatchTransferred(batch: PurchaseBatchLite) {
  return (
    batch.purchases.length > 0 &&
    batch.purchases.every(isPurchaseFullyTransferred)
  )
}

export function isPurchaseBatchPartiallyTransferred(batch: PurchaseBatchLite) {
  return (
    batch.purchases.some(isPurchaseTransferred) && !isPurchaseBatchTransferred(batch)
  )
}

export function buildPurchaseBatchTransferPayload(
  batch: PurchaseBatchLite,
  selections?: PurchaseTransferSelection[]
) {
  const hasExplicitSelections = Array.isArray(selections)
  const selectedQuantities = new Map<number, number>()

  if (hasExplicitSelections) {
    for (const selection of selections) {
      if (selection.quantity <= 0) {
        continue
      }

      selectedQuantities.set(
        selection.purchaseId,
        (selectedQuantities.get(selection.purchaseId) ?? 0) + selection.quantity
      )
    }
  }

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

    const selectedQuantity = hasExplicitSelections
      ? selectedQuantities.get(purchase.id) ?? 0
      : getPurchaseRemainingQuantity(purchase)

    if (selectedQuantity <= 0) {
      continue
    }

    const remainingQuantity = getPurchaseRemainingQuantity(purchase)
    if (selectedQuantity > remainingQuantity) {
      throw new Error(
        `Selected quantity exceeds remaining stock for purchase ${purchase.id}`
      )
    }

    itemsMap.set(
      variantAssignmentId,
      (itemsMap.get(variantAssignmentId) ?? 0) + selectedQuantity
    )

    purchaseLinks.push({
      purchaseId: purchase.id,
      variantAssignmentId,
      quantity: selectedQuantity,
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
