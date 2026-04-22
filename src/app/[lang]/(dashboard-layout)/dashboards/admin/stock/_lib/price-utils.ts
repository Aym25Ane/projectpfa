// Utility functions for stock value calculations.
// NOTE: these are pricing display contexts, not RBAC role names.
// Access control must always be enforced via permissions.

export type StockValueView = "admin" | "warehouse"
export type UserRole = StockValueView
export type PriceType = "buy" | "selling" | "pos" | "warehouse"

/**
 * Get the appropriate price field based on user role
 * Admin sees buy price (cost basis)
 * Warehouse sees warehouse price (their selling price)
 */
export function getPriceForRole(
  product: {
    buyPrice: number
    sellingPrice: number
    posPrice: number
    wareHousePrice: number
  },
  role: StockValueView
): number {
  switch (role) {
    case "admin":
      return product.buyPrice
    case "warehouse":
      return product.wareHousePrice
    default:
      return product.sellingPrice
  }
}

/**
 * Calculate total stock value based on user role
 */
export function calculateStockValue(
  stocks: Array<{
    quantity: number
    productVariantAssignment: {
      product: {
        buyPrice: number
        sellingPrice: number
        posPrice: number
        wareHousePrice: number
      }
    }
  }>,
  role: StockValueView
): number {
  return stocks.reduce((sum, stock) => {
    const price = getPriceForRole(stock.productVariantAssignment.product, role)
    return sum + stock.quantity * price
  }, 0)
}

/**
 * Get price label based on user role
 */
export function getPriceLabelForRole(role: StockValueView): string {
  switch (role) {
    case "admin":
      return "Cost Value" // Buy price total
    case "warehouse":
      return "Inventory Value" // Warehouse price total
    default:
      return "Total Value"
  }
}
