import { z } from "zod"

export const returnItemSchema = z.object({
  productVariantAssignmentId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  reason: z.string().trim().max(500).optional(),
})

export const processReturnSchema = z.object({
  items: z.array(returnItemSchema).min(1, "At least one item is required"),
  notes: z.string().optional(),
})

export const scanQRCodeForReturnSchema = z.object({
  code: z.string().min(1, "QR code is required"),
})

export type ReturnItemSchema = z.infer<typeof returnItemSchema>
export type ProcessReturnSchema = z.infer<typeof processReturnSchema>
export type ScanQRCodeForReturnSchema = z.infer<
  typeof scanQRCodeForReturnSchema
>
