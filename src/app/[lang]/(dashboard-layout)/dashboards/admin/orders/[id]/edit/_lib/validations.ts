import { z } from "zod"

// Customer information validation for edit
// Moroccan phone: +212XXXXXXXXX or 0XXXXXXXXX (9 digits after prefix)
const moroccanPhoneRegex = /^(?:\+212|0)[5-7]\d{8}$/

export const editCustomerInfoSchema = z.object({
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

// Order item edit validation
export const editOrderItemSchema = z.object({
  id: z.number().int().positive(),
  productId: z.number().int().positive(),
  variantAssignmentId: z.number().int().positive(),
  warehouseStockId: z.number().int().positive(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  price: z.number().positive("Price must be positive"),
  totalPrice: z.number().positive("Total price must be positive"),
})

// New order item for adding to existing order
export const newOrderItemSchema = z.object({
  productId: z.number().int().positive(),
  variantAssignmentId: z.number().int().positive(),
  warehouseStockId: z.number().int().positive(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  price: z.number().positive("Price must be positive"),
})

// Order edit validation
export const editOrderSchema = z.object({
  id: z.number().int().positive(),
  destinationCityId: z.number().int().positive().optional(),
  pricingPolicyId: z.number().int().positive().nullable().optional(),
  pricingSource: z.enum(["CITY_POLICY", "CITY_WAREHOUSE_OVERRIDE"]).optional(),
  customerId: z.number().int().positive().optional(),
  customerInfo: editCustomerInfoSchema,
  existingItems: z.array(editOrderItemSchema).optional().default([]),
  newItems: z.array(newOrderItemSchema).optional().default([]),
  removedItemIds: z.array(z.number().int().positive()).optional().default([]),
  deliveryFeeId: z.number().int().positive().optional(),
  deliveryFeeAmount: z.number().nonnegative().optional(),
  paymentMethod: z.enum([
    "CASH_ON_DELIVERY",
    "CASH",
    "CREDIT_CARD",
    "DEBIT_CARD",
    "BANK_TRANSFER",
    "MOBILE_PAYMENT",
    "CHEQUE",
  ]),
  status: z.enum([
    "NOT_CONFIRMED",
    "FORCE_CONFIRMED",
    "CONFIRMED",
    "PROCESSING",
  ]),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]),
  notes: z.string().optional(),
})

// Order cart item validation for edit
export const editOrderCartItemSchema = z.object({
  id: z.string(),
  orderItemId: z.number().int().positive().optional(), // For existing items
  productId: z.number().int().positive(),
  variantAssignmentId: z.number().int().positive(),
  warehouseStockId: z.number().int().positive(),
  productName: z.string(),
  variantDetails: z.string(),
  productCode: z.string(),
  sellingPrice: z.number().positive(),
  quantity: z.number().int().min(1),
  availableStock: z.number().int().min(0),
  imageUrl: z.string().optional(),
  addedAt: z.date(),
  addMethod: z.enum(["SCANNER", "MANUAL", "EXISTING"]),
  isExisting: z.boolean().default(false),
  isModified: z.boolean().default(false),
  isRemoved: z.boolean().default(false),
})

// Order cart validation for edit
export const editOrderCartSchema = z.object({
  items: z.array(editOrderCartItemSchema),
  totalItems: z.number().int().min(0),
  totalValue: z.number().min(0),
  warehouseId: z.number().int().positive(),
  warehouseName: z.string(),
  originalOrderId: z.number().int().positive(),
})

// Customer lookup validation for edit
export const editCustomerLookupSchema = z.object({
  phone: z
    .string()
    .min(10, "Phone number must be at least 10 digits")
    .regex(
      moroccanPhoneRegex,
      "Phone must be a valid Moroccan number (+212XXXXXXXXX or 0XXXXXXXXX)"
    ),
  excludeOrderId: z.number().int().positive(), // Exclude current order from history
})

// QR code validation for order edit
export const editOrderQRCodeSchema = z.object({
  code: z.string().min(1, "QR code cannot be empty"),
  orderId: z.number().int().positive(),
})

// Manual order item validation for edit
export const editManualOrderItemSchema = z.object({
  productId: z.number().int().positive(),
  variantAssignmentId: z.number().int().positive(),
  warehouseStockId: z.number().int().positive(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  orderId: z.number().int().positive(),
})

// Manual order items batch validation for edit
export const editManualOrderItemsBatchSchema = z.object({
  items: z
    .array(editManualOrderItemSchema)
    .min(1, "At least one item is required"),
  orderId: z.number().int().positive(),
})

// Export types
export type EditCustomerInfoSchema = z.infer<typeof editCustomerInfoSchema>
export type EditOrderItemSchema = z.infer<typeof editOrderItemSchema>
export type NewOrderItemSchema = z.infer<typeof newOrderItemSchema>
export type EditOrderSchema = z.infer<typeof editOrderSchema>
export type EditOrderCartItemSchema = z.infer<typeof editOrderCartItemSchema>
export type EditOrderCartSchema = z.infer<typeof editOrderCartSchema>
export type EditCustomerLookupSchema = z.infer<typeof editCustomerLookupSchema>
export type EditOrderQRCodeSchema = z.infer<typeof editOrderQRCodeSchema>
export type EditManualOrderItemSchema = z.infer<
  typeof editManualOrderItemSchema
>
export type EditManualOrderItemsBatchSchema = z.infer<
  typeof editManualOrderItemsBatchSchema
>
