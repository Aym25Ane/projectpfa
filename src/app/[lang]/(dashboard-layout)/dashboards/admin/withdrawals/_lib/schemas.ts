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

export type BulkUpdateWithdrawalsSchema = z.infer<typeof bulkUpdateWithdrawalsSchema>
