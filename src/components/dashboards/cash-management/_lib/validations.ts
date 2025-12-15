import { z } from "zod"

// Schema for initializing cash balance (admin only)
export const initialBalanceSchema = z.object({
  initialBalance: z
    .number({ required_error: "Initial balance is required" })
    .min(0, "Initial balance cannot be negative"),
  notes: z.string().optional(),
})

export type InitialBalanceInput = z.infer<typeof initialBalanceSchema>

// Schema for recording a withdrawal
export const withdrawalSchema = z.object({
  amount: z
    .number({ required_error: "Amount is required" })
    .positive("Amount must be greater than 0"),
  reason: z.string().optional(),
})

export type WithdrawalInput = z.infer<typeof withdrawalSchema>

// Schema for filtering cash data
export const cashFilterSchema = z.object({
  warehouseId: z.number().optional(),
})

export type CashFilterInput = z.infer<typeof cashFilterSchema>
