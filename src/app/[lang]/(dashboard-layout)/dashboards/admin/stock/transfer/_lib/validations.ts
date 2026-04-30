import { z } from "zod"

// Barcode format: {productCode}-{variantId}-{assignmentId}
// Product code can contain hyphens, but last two segments must be numeric
export const scanBarcodeSchema = z
  .string()
  .min(5, "Barcode too short")
  .regex(/^.+-\d+-\d+$/, "Invalid barcode format")

// Search and filter validation
export const transferSearchParamsSchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  perPage: z.coerce.number().min(1).max(100).default(12),
  lowStock: z.enum(["true", "false"]).optional(),
  availableOnly: z.enum(["true", "false"]).optional(),
})

// Cart item validation
export const addToCartSchema = z.object({
  productId: z.number().positive(),
  variantAssignmentId: z.number().positive(),
  quantity: z.number().positive().min(1),
})

export const updateCartItemSchema = z.object({
  variantAssignmentId: z.number().positive(),
  quantity: z.number().min(0), // Allow 0 to remove item
})

// Transfer validation
export const transferItemSchema = z.object({
  variantAssignmentId: z.number().positive(),
  quantity: z.number().positive().min(1),
})

export const purchaseTransferLinkSchema = z.object({
  purchaseId: z.number().positive(),
  variantAssignmentId: z.number().positive(),
  quantity: z.number().positive().min(1),
})

export const transferFormSchema = z.object({
  warehouseId: z.number().positive(),
  items: z.array(transferItemSchema).min(1, "At least one item is required"),
  notes: z.string().optional(),
  purchaseLinks: z.array(purchaseTransferLinkSchema).optional(),
})

// Warehouse validation
export const warehouseSelectSchema = z.object({
  warehouseId: z.number().positive(),
})

export type TransferSearchParams = z.infer<typeof transferSearchParamsSchema>
export type AddToCartData = z.infer<typeof addToCartSchema>
export type UpdateCartItemData = z.infer<typeof updateCartItemSchema>
export type TransferFormData = z.infer<typeof transferFormSchema>
export type TransferItemData = z.infer<typeof transferItemSchema>
export type PurchaseTransferLinkData = z.infer<typeof purchaseTransferLinkSchema>
export type WarehouseSelectData = z.infer<typeof warehouseSelectSchema>
