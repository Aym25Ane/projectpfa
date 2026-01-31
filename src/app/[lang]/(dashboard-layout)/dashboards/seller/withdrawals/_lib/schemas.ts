import { z } from "zod"

// ============================================================================
// Validation Schemas
// ============================================================================

export const createWithdrawalSchema = z.object({
  benefitIds: z.array(z.string()).min(1, "Select at least one order"),
  notes: z.string().optional(),
})

export type CreateWithdrawalSchema = z.infer<typeof createWithdrawalSchema>

export const cancelWithdrawalSchema = z.object({
  withdrawalId: z.string(),
})

export type CancelWithdrawalSchema = z.infer<typeof cancelWithdrawalSchema>
