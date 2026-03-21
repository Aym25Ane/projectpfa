import { z } from "zod"

const internalDeliveryStatusSchema = z.enum([
  "PAID",
  "NOT_PAID",
  "INVOICED",
  "REIMBURSED",
  "NEW_PARCEL",
  "WAITING_PICKUP",
  "PRE_PICKED_UP",
  "PICKED_UP",
  "SENT",
  "SENT_TO_AGENCY",
  "RECEIVED",
  "RECEIVED_IN_AGENCY",
  "DISTRIBUTION",
  "IN_PROGRESS",
  "SCHEDULED",
  "SCHEDULED_TODAY",
  "OUT_OF_AREA",
  "NO_ANSWER",
  "NO_ANSWER_DAY_2",
  "NO_ANSWER_DAY_3",
  "UNREACHABLE",
  "VOICEMAIL",
  "PHONE_NUMBER_ERROR",
  "NO_ADDRESS",
  "NO_ANSWER_TEAM",
  "UNREACHABLE_TEAM",
  "VOICEMAIL_TEAM",
  "CANCELLED_TEAM",
  "POSTPONED_TEAM",
  "CUSTOMER_INTERESTED",
  "NO_ANSWER_WITH_MOVE",
  "NO_ANSWER_WITH_MOVE_DAY_2",
  "NO_ANSWER_WITH_MOVE_DAY_3",
  "POSTPONED",
  "DELIVERED",
  "RETURNED",
  "CANCELLED",
  "REFUSED",
  "DAMAGED",
  "BAM_SEIZED",
])

const defaultReturnedStatuses = [
  "RETURNED",
  "REFUSED",
  "CANCELLED",
  "NOT_PAID",
] as const

const forceConfirmRuleSchema = z
  .object({
    id: z.string().optional(),
    ruleType: z.enum([
      "PENDING_ORDERS",
      "IN_DELIVERY_ORDERS",
      "RETURNED_ORDERS",
      "REFUSED_DELIVERIES",
    ]),
    operator: z.enum(["GTE", "GT", "LTE", "LT", "EQ"]),
    threshold: z.coerce.number().int().min(0),
    returnedStatuses: z.array(internalDeliveryStatusSchema).optional(),
    windowDays: z
      .union([z.coerce.number().int().min(1), z.literal(""), z.null()])
      .optional()
      .transform((value) => {
        if (value === "" || value === null || value === undefined) return null
        return Number(value)
      }),
    isHardTrigger: z.boolean().default(true),
    weight: z.coerce.number().int().min(0).default(0),
    enabled: z.boolean().default(true),
  })
  .transform((rule) => {
    if (rule.ruleType !== "RETURNED_ORDERS") {
      return {
        ...rule,
        returnedStatuses: undefined,
      }
    }

    return {
      ...rule,
      returnedStatuses:
        rule.returnedStatuses && rule.returnedStatuses.length > 0
          ? rule.returnedStatuses
          : [...defaultReturnedStatuses],
    }
  })

export const upsertForceConfirmPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().min(2).max(120),
    scope: z.enum(["GLOBAL", "SELLER"]),
    sellerId: z.string().optional().nullable(),
    isActive: z.boolean().default(false),
    notes: z.string().max(1000).optional().nullable(),
    rules: z.array(forceConfirmRuleSchema).min(1),
  })
  .superRefine((value, ctx) => {
    if (value.scope === "SELLER" && !value.sellerId) {
      ctx.addIssue({
        path: ["sellerId"],
        code: z.ZodIssueCode.custom,
        message: "Seller is required when scope is SELLER",
      })
    }
  })

export const deleteForceConfirmPolicySchema = z.object({
  id: z.string().min(1),
})

export type UpsertForceConfirmPolicySchema = z.infer<
  typeof upsertForceConfirmPolicySchema
>
