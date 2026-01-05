/**
 * Utility functions for order management
 */

/**
 * Generate a consistent order number format
 * Format: {storeName}_{YYYY-MM-DD}_{orderId}
 * Example: HijabFashion_2025-08-26_0001
 * Falls back to sellerFirstName if storeName is not available
 */
export function generateOrderNumber(
  sellerIdentifier: string,
  createdAt: Date,
  orderId: number
): string {
  const dateStr = createdAt.toISOString().split("T")[0]
  const uniqueId = orderId.toString().padStart(4, "0")
  return `${sellerIdentifier}_${dateStr}_${uniqueId}`
}

/**
 * Parse order number components (for search/filtering)
 */
export function parseOrderNumber(orderNumber: string) {
  const parts = orderNumber.split("_")
  if (parts.length !== 3) {
    return null
  }

  return {
    sellerIdentifier: parts[0], // Can be storeName or firstName
    date: parts[1],
    orderId: parseInt(parts[2], 10),
  }
}
