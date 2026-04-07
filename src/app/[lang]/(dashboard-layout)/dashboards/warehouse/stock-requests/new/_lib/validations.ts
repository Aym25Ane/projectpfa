import { z } from "zod"

// Source selection validation
export const sourceSelectionSchema = z.object({
  sourceType: z.enum(["MAIN_STOCK", "WAREHOUSE"]),
  sourceWarehouseId: z.coerce.number().optional(),
})

// Stock request creation validation
export const createStockRequestSchema = z.object({
  sourceType: z.enum(["MAIN_STOCK", "WAREHOUSE"]),
  sourceWarehouseId: z.coerce.number().optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  items: z
    .array(
      z.object({
        productVariantAssignmentId: z.coerce.number(),
        requestedQuantity: z.coerce
          .number()
          .min(1, "Quantity must be at least 1"),
      })
    )
    .min(1, "At least one item is required"),
  notes: z.string().optional(),
})

// Product search validation for stock requests
export const getStockForRequestSchema = z.object({
  sourceType: z.enum(["MAIN_STOCK", "WAREHOUSE"]),
  sourceWarehouseId: z.coerce.number().optional(),
  search: z.string().optional(),
  category: z.string().optional(),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  sort: z.string().default("name"),
  order: z.enum(["asc", "desc"]).default("asc"),
})

// Product variants for request validation
export const getProductVariantsForRequestSchema = z.object({
  productId: z.coerce.number(),
  sourceType: z.enum(["MAIN_STOCK", "WAREHOUSE"]),
  sourceWarehouseId: z.coerce.number().optional(),
})

// QR code validation for stock requests
export const qrCodeStockRequestSchema = z.object({
  qrCode: z.string().min(1, "QR code is required"),
  sourceType: z.enum(["MAIN_STOCK", "WAREHOUSE"]),
  sourceWarehouseId: z.coerce.number().optional(),
})

// Request item validation
export const stockRequestItemSchema = z.object({
  productId: z.coerce.number(),
  variantAssignmentId: z.coerce.number(),
  stockId: z.coerce.number(),
  quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
})

export type SourceSelectionSchema = z.infer<typeof sourceSelectionSchema>
export type CreateStockRequestSchema = z.infer<typeof createStockRequestSchema>
export type GetStockForRequestSchema = z.infer<typeof getStockForRequestSchema>
export type GetProductVariantsForRequestSchema = z.infer<
  typeof getProductVariantsForRequestSchema
>
export type QRCodeStockRequestSchema = z.infer<typeof qrCodeStockRequestSchema>
export type StockRequestItemSchema = z.infer<typeof stockRequestItemSchema>
