// Utility functions for stock value calculations
// This ensures consistent price calculations across admin and warehouse contexts

export type UserRole = 'admin' | 'warehouse'
export type PriceType = 'buy' | 'selling' | 'affiliate' | 'warehouse'

/**
 * Get the appropriate price field based on user role
 * Admin sees buy price (cost basis)
 * Warehouse sees warehouse price (their selling price)
 */
export function getPriceForRole(
  product: {
    buyPrice: number
    sellingPrice: number
    affiliatePrice: number
    wareHousePrice: number
  },
  role: UserRole
): number {
  switch (role) {
    case 'admin':
      return product.buyPrice
    case 'warehouse':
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
        affiliatePrice: number
        wareHousePrice: number
      }
    }
  }>,
  role: UserRole
): number {
  return stocks.reduce((sum, stock) => {
    const price = getPriceForRole(stock.productVariantAssignment.product, role)
    return sum + (stock.quantity * price)
  }, 0)
}

/**
 * Get price label based on user role
 */
export function getPriceLabelForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Cost Value' // Buy price total
    case 'warehouse':
      return 'Inventory Value' // Warehouse price total
    default:
      return 'Total Value'
  }
}
