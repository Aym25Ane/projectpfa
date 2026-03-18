import { z } from "zod"

// ============================================================================
// Validation Schemas
// ============================================================================

export const reviewWithdrawalSchema = z.object({
  withdrawalId: z.string(),
  action: z.enum(["start_review", "approve", "reject"]),
  // For selective approval - only approve specific orders
  approvedBenefitIds: z.array(z.string()).optional(),
  adminNotes: z.string().optional(),
  rejectionReason: z.string().optional(),
})

export type ReviewWithdrawalSchema = z.infer<typeof reviewWithdrawalSchema>

export const updateWithdrawalBenefitDeliveryFeeSchema = z.object({
  withdrawalId: z.string().min(1),
  benefitId: z.string().min(1),
  deliveryFee: z.number().finite().min(0),
})

export type UpdateWithdrawalBenefitDeliveryFeeSchema = z.infer<
  typeof updateWithdrawalBenefitDeliveryFeeSchema
>

export const getPendingDeliveryFeeMismatchesSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
})

export type GetPendingDeliveryFeeMismatchesSchema = z.infer<
  typeof getPendingDeliveryFeeMismatchesSchema
>

export const syncDeliveryFeeMismatchSchema = z.object({
  benefitId: z.string().min(1),
})

export type SyncDeliveryFeeMismatchSchema = z.infer<
  typeof syncDeliveryFeeMismatchSchema
>

export const processPaymentSchema = z.object({
  withdrawalId: z.string(),
  paymentMethod: z.string().min(1, "Payment method is required"),
  paymentRef: z.string().optional(),
  adminNotes: z.string().optional(),
})

export type ProcessPaymentSchema = z.infer<typeof processPaymentSchema>

export const bulkUpdateWithdrawalsSchema = z.object({
  withdrawalIds: z.array(z.string()).min(1),
  action: z.enum(["approve", "reject", "mark_paid"]),
  adminNotes: z.string().optional(),
  rejectionReason: z.string().optional(),
  paymentMethod: z.string().optional(),
  paymentRef: z.string().optional(),
})

export type BulkUpdateWithdrawalsSchema = z.infer<
  typeof bulkUpdateWithdrawalsSchema
>
