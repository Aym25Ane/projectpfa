/**
 * Utility functions for order management
 */

/**
 * Generate a consistent order number format
 * Format: {sellerFirstName}_{YYYY-MM-DD}_{orderId}
 * Example: John_2025-08-26_0001
 */
export function generateOrderNumber(sellerFirstName: string, createdAt: Date, orderId: number): string {
  const dateStr = createdAt.toISOString().split('T')[0]
  const uniqueId = orderId.toString().padStart(4, '0')
  return `${sellerFirstName}_${dateStr}_${uniqueId}`
}

/**
 * Parse order number components (for search/filtering)
 */
export function parseOrderNumber(orderNumber: string) {
  const parts = orderNumber.split('_')
  if (parts.length !== 3) {
    return null
  }
  
  return {
    sellerFirstName: parts[0],
    date: parts[1],
    orderId: parseInt(parts[2], 10)
  }
}

