import { z } from "zod"

export const reminderUpsertSchema = z.object({
  reminderId: z.string().optional().nullable(),
  isEnabled: z.boolean(),
  provider: z.enum(["META", "TWILIO"]),
  senderPhoneNumberId: z.string().optional().nullable(),
  sendTimeUtc: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:mm format"),
  timezone: z.string().trim().min(1, "Timezone is required"),
  skipWeekends: z.boolean(),
  introText: z.string().trim().optional().nullable(),
  products: z
    .array(
      z.object({
        productId: z.number().int(),
        priority: z.number().int(),
        customNote: z.string().trim().optional().nullable(),
      })
    )
    .max(50),
})

export type ReminderUpsertInput = z.infer<typeof reminderUpsertSchema>

export const fetchInventorySchema = z.object({
  productIds: z.array(z.number().int()).max(50),
})

export const triggerSendSchema = z.object({
  reminderId: z.string().min(1),
  preview: z
    .object({
      intro: z.string().optional().nullable(),
      products: z
        .array(
          z.object({
            content: z.string(),
            imageUrl: z.string().url().optional().nullable(),
          })
        )
        .max(50),
      productCount: z.number().int().nonnegative(),
    })
    .optional(),
})

export type TriggerSendInput = z.infer<typeof triggerSendSchema>
