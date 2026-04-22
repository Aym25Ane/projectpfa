import { ProductStatus, VariantType } from "@prisma/client"
import { z } from "zod"

// QR Code validation schema
export const qrCodeSchema = z.object({
  code: z.string().min(1, "QR code cannot be empty"),
})

// Product search filters schema
export const productSearchSchema = z.object({
  search: z.string().optional(),
  categoryId: z.number().optional(),
  providerId: z.string().optional(),
  status: z.nativeEnum(ProductStatus).optional(),
  variantType: z.nativeEnum(VariantType).optional(),
  priceMin: z.number().min(0).optional(),
  priceMax: z.number().min(0).optional(),
  dateFrom: z.date().optional(),
  dateTo: z.date().optional(),
  page: z.number().min(1).default(1),
  pageSize: z.number().min(1).max(100).default(20),
})

// Manual selection item schema
export const manualSelectionItemSchema = z.object({
  productId: z.number().min(1),
  variantAssignmentId: z.number().min(1),
  quantity: z.number().min(1).max(10000),
})

// Manual selection batch schema
export const manualSelectionBatchSchema = z.object({
  items: z
    .array(manualSelectionItemSchema)
    .min(1, "At least one item is required"),
})

// Purchase cart item schema
export const purchaseCartItemSchema = z.object({
  id: z.string(),
  productId: z.number(),
  variantAssignmentId: z.number(),
  productName: z.string(),
  variantDetails: z.string(),
  productCode: z.string(),
  buyPrice: z.number().min(0),
  quantity: z.number().min(1),
  provider: z.string(),
  imageUrl: z.string().optional(),
  addedAt: z.date(),
  addMethod: z.enum(["SCANNER", "MANUAL"]),
})

// Purchase processing schema
export const processPurchaseSchema = z.object({
  items: z.array(purchaseCartItemSchema).min(1, "Cart cannot be empty"),
  notes: z.string().optional(),
})

// Cart update schemas
export const updateQuantitySchema = z.object({
  itemId: z.string(),
  quantity: z.number().min(1).max(10000),
})

export const removeItemSchema = z.object({
  itemId: z.string(),
})

// Product variant assignment validation
export const productVariantAssignmentSchema = z.object({
  productId: z.number(),
})

// QR Code format validation - matches the format: {productCode}-{variantId}-{assignmentId}
// Allows product code to contain hyphens, but requires at least 3 parts total
export const qrCodeFormatSchema = z
  .string()
  .regex(
    /^.+-\d+-\d+$/,
    "Invalid QR code format. Expected format: PRODUCTCODE-VARIANTID-ASSIGNMENTID"
  )

// Pagination schema
export const paginationSchema = z.object({
  page: z.number().min(1).default(1),
  pageSize: z.number().min(1).max(100).default(20),
})

// Export types for use in components
export type QrCodeInput = z.infer<typeof qrCodeSchema>
export type ProductSearchFilters = z.infer<typeof productSearchSchema>
export type ManualSelectionItem = z.infer<typeof manualSelectionItemSchema>
export type ManualSelectionBatch = z.infer<typeof manualSelectionBatchSchema>
export type PurchaseCartItem = z.infer<typeof purchaseCartItemSchema>
export type ProcessPurchase = z.infer<typeof processPurchaseSchema>
export type UpdateQuantity = z.infer<typeof updateQuantitySchema>
export type RemoveItem = z.infer<typeof removeItemSchema>
export type ProductVariantAssignment = z.infer<
  typeof productVariantAssignmentSchema
>
