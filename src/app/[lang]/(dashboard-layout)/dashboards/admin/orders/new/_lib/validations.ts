import { z } from "zod"

// Order creation search params validation
export const orderCreationSearchParamsSchema = z.object({
  warehouseId: z.string().optional(),
  step: z.enum(["1", "2", "3"]).optional().default("1"),
  mode: z.enum(["scanner", "manual"]).optional().default("scanner"),
})

// QR code validation for orders (reuse pattern from purchases)
export const orderQRCodeSchema = z.object({
  code: z.string().min(1, "QR code cannot be empty"),
})

// QR code format validation
export const orderQRCodeFormatSchema = z
  .string()
  .regex(
    /^.+-\d+-\d+$/,
    "QR code must be in format: PRODUCTCODE-VARIANTID-ASSIGNMENTID"
  )

// Warehouse selection validation
export const warehouseSelectionSchema = z.object({
  warehouseId: z.number().int().positive("Please select a valid warehouse"),
})

// Manual order item validation
export const manualOrderItemSchema = z.object({
  productId: z.number().int().positive(),
  variantAssignmentId: z.number().int().positive(),
  warehouseStockId: z.number().int().positive(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
})

// Manual order items batch validation
export const manualOrderItemsBatchSchema = z.object({
  items: z.array(manualOrderItemSchema).min(1, "At least one item is required"),
})

// Customer information validation
// Moroccan phone: +212XXXXXXXXX or 0XXXXXXXXX (9 digits after prefix)
const moroccanPhoneRegex = /^(?:\+212|0)[5-7]\d{8}$/

export const customerInfoSchema = z.object({
  name: z.string().min(1, "Customer name is required"),
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .regex(
      moroccanPhoneRegex,
      "Phone must be a valid Moroccan number (+212XXXXXXXXX or 0XXXXXXXXX)"
    ),
  address: z.string().min(1, "Address is required"),
  city: z.string().min(1, "City is required"),
  notes: z.string().optional(),
})

// Customer lookup validation
export const customerLookupSchema = z.object({
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .regex(
      moroccanPhoneRegex,
      "Phone must be a valid Moroccan number (+212XXXXXXXXX or 0XXXXXXXXX)"
    ),
})

// Order creation validation
export const createOrderSchema = z.object({
  warehouseId: z.number().int().positive().optional(),
  destinationCityId: z.number().int().positive().optional(),
  pricingPolicyId: z.number().int().positive().nullable().optional(),
  pricingSource: z.enum(["CITY_POLICY", "CITY_WAREHOUSE_OVERRIDE"]).optional(),
  customerId: z.number().int().positive().optional(),
  customerInfo: customerInfoSchema,
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        variantAssignmentId: z.number().int().positive(),
        warehouseStockId: z.number().int().positive().optional(),
        quantity: z.number().int().min(1),
        sellingPrice: z.number().positive(),
      })
    )
    .min(1, "At least one item is required"),
  deliveryFeeId: z.number().int().positive().optional(),
  deliveryFeeAmount: z.number().nonnegative().optional(), // Actual delivery fee amount for stats
  paymentMethod: z.enum(["CASH_ON_DELIVERY", "CREDIT_CARD", "BANK_TRANSFER"]),
  status: z
    .enum(["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED"])
    .default("NOT_CONFIRMED"),
  notes: z.string().optional(),
})

// Order cart item validation
export const orderCartItemSchema = z.object({
  id: z.string(),
  productId: z.number().int().positive(),
  variantAssignmentId: z.number().int().positive(),
  warehouseStockId: z.number().int().positive(),
  productName: z.string(),
  variantDetails: z.string(),
  productCode: z.string(),
  buyPrice: z.number().positive(),
  sellingPrice: z.number().positive(),
  customPrice: z.number().positive(),
  quantity: z.number().int().min(1),
  availableStock: z.number().int().min(0),
  imageUrl: z.string().optional(),
  addedAt: z.date(),
  addMethod: z.enum(["SCANNER", "MANUAL"]),
})

// Order cart validation
export const orderCartSchema = z.object({
  items: z.array(orderCartItemSchema),
  totalItems: z.number().int().min(0),
  totalValue: z.number().min(0),
  warehouseId: z.number().int().positive().optional(),
  warehouseName: z.string().optional(),
})

// Warehouse stock search validation
export const warehouseStockSearchSchema = z.object({
  warehouseId: z.number().int().positive(),
  search: z.string().optional(),
  category: z.string().optional(),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
  sort: z.string().optional().default("name"),
  order: z.enum(["asc", "desc"]).optional().default("asc"),
})

// Export types
export type OrderCreationSearchParamsSchema = z.infer<
  typeof orderCreationSearchParamsSchema
>
export type OrderQRCodeSchema = z.infer<typeof orderQRCodeSchema>
export type WarehouseSelectionSchema = z.infer<typeof warehouseSelectionSchema>
export type ManualOrderItemSchema = z.infer<typeof manualOrderItemSchema>
export type ManualOrderItemsBatchSchema = z.infer<
  typeof manualOrderItemsBatchSchema
>
export type CustomerInfoSchema = z.infer<typeof customerInfoSchema>
export type CustomerLookupSchema = z.infer<typeof customerLookupSchema>
export type CreateOrderSchema = z.infer<typeof createOrderSchema>
export type OrderCartItemSchema = z.infer<typeof orderCartItemSchema>
export type OrderCartSchema = z.infer<typeof orderCartSchema>
export type WarehouseStockSearchSchema = z.infer<
  typeof warehouseStockSearchSchema
>
