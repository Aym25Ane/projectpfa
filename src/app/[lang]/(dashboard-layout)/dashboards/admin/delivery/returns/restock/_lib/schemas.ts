import { z } from "zod"

// Schema for scanning a tracking number
export const scanTrackingNumberSchema = z.object({
  trackingNumber: z
    .string()
    .min(1, "Tracking number is required")
    .transform((val) => val.trim()),
  scopeWarehouseId: z.number().int().positive().optional(),
})

export type ScanTrackingNumberInput = z.infer<typeof scanTrackingNumberSchema>

// Schema for individual item restock processing
export const restockItemSchema = z.object({
  orderItemId: z.number(),
  productVariantAssignmentId: z.number(),
  quantity: z.number().min(1), // Original quantity from order
  condition: z.enum(["GOOD", "DAMAGED"]),
  restockedQuantity: z.number().min(0),
  damagedQuantity: z.number().min(0),
  damageReason: z
    .enum([
      "BROKEN",
      "TORN",
      "STAINED",
      "WATER_DAMAGE",
      "MISSING_PARTS",
      "WRONG_ITEM",
      "USED",
      "OTHER",
    ])
    .optional()
    .nullable(),
  damageNotes: z.string().optional().nullable(),
})

export type RestockItemInput = z.infer<typeof restockItemSchema>

// Schema for processing the entire return restock
export const processRestockSchema = z.object({
  deliveryId: z.string().min(1, "Delivery ID is required"),
  deliveryType: z.enum(["INTERNAL", "EXTERNAL"]),
  orderId: z.number(),
  scopeWarehouseId: z.number().int().positive().optional(),
  items: z.array(restockItemSchema).min(1, "At least one item is required"),
})

export type ProcessRestockInput = z.infer<typeof processRestockSchema>

// Damage reason display labels
export const DAMAGE_REASON_LABELS: Record<string, string> = {
  BROKEN: "Broken / Shattered",
  TORN: "Torn / Ripped",
  STAINED: "Stained",
  WATER_DAMAGE: "Water Damage",
  MISSING_PARTS: "Missing Parts",
  WRONG_ITEM: "Wrong Item Returned",
  USED: "Shows Signs of Use",
  OTHER: "Other",
}
