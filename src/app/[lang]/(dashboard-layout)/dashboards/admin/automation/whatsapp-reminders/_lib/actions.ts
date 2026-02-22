"use server"

import { auth } from "@/auth"
import { AutomatedReminderRunStatus } from "@prisma/client"

import type { ReminderUpsertInput, TriggerSendInput } from "./validations"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  WHATSAPP_REMINDER_TYPE,
  getProductInventorySnapshots,
  getWhatsappReminderPageData,
} from "./queries"
import { executeWhatsappReminderRun } from "./reminder-delivery"
import {
  fetchInventorySchema,
  reminderUpsertSchema,
  triggerSendSchema,
} from "./validations"

const FALLBACK_REMINDER_NAME = "Daily WhatsApp Stock Reminder"

export async function saveWhatsappReminder(rawInput: ReminderUpsertInput) {
  await requirePermission("automation:manage")

  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return {
        data: null,
        error: "Unauthorized",
      }
    }

    const input = reminderUpsertSchema.parse(rawInput)
    let reminderId = input.reminderId ?? undefined

    const explicitSenderId = input.senderPhoneNumberId?.trim() ?? ""
    const fallbackSenderId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? ""
    const senderPhoneNumberId = explicitSenderId || fallbackSenderId

    if (!senderPhoneNumberId) {
      throw new Error(
        "A WhatsApp sender phone number ID is required. Provide it in the form or configure WHATSAPP_PHONE_NUMBER_ID."
      )
    }

    await db.$transaction(async (tx) => {
      const baseData = {
        isEnabled: input.isEnabled,
        provider: input.provider,
        whatsAppGroupId: senderPhoneNumberId,
        sendTimeUtc: input.sendTimeUtc,
        timezone: input.timezone,
        skipWeekends: input.skipWeekends,
        introText: input.introText?.trim() || null,
        updatedById: userId,
      }

      if (reminderId) {
        await tx.automatedReminder.update({
          where: { id: reminderId },
          data: baseData,
        })

        await tx.automatedReminderProduct.deleteMany({
          where: { reminderId },
        })
      } else {
        const reminder = await tx.automatedReminder.create({
          data: {
            ...baseData,
            name: FALLBACK_REMINDER_NAME,
            type: WHATSAPP_REMINDER_TYPE,
            createdById: userId,
          },
        })

        reminderId = reminder.id
      }

      if (input.products.length > 0 && reminderId) {
        await tx.automatedReminderProduct.createMany({
          data: input.products.map((product, index) => ({
            reminderId: reminderId!,
            productId: product.productId,
            priority: product.priority ?? index,
            customNote: product.customNote?.trim() || null,
          })),
        })
      }
    })

    const refreshed = await getWhatsappReminderPageData()

    return {
      data: refreshed,
      error: null,
    }
  } catch (error) {
    console.error("Failed to save WhatsApp reminder", error)

    const message =
      error instanceof Error ? error.message : "Unable to save reminder"

    return {
      data: null,
      error: message,
    }
  }
}

export async function fetchInventoryForProducts(rawInput: {
  productIds: number[]
}) {
  await requirePermission("automation:manage")

  try {
    const input = fetchInventorySchema.parse(rawInput)
    const data = await getProductInventorySnapshots(input.productIds)

    return {
      data,
      error: null,
    }
  } catch (error) {
    console.error("Failed to fetch reminder inventory", error)

    const message =
      error instanceof Error ? error.message : "Unable to load inventory"

    return {
      data: [],
      error: message,
    }
  }
}

export async function triggerManualReminderSend(rawInput: TriggerSendInput) {
  await requirePermission("automation:manage")

  try {
    const session = await auth()
    const userId = session?.user?.id

    if (!userId) {
      return {
        data: null,
        error: "Unauthorized",
      }
    }

    const input = triggerSendSchema.parse(rawInput)

    const delivery = await executeWhatsappReminderRun({
      reminderId: input.reminderId,
      initiatedByUserId: userId,
      preview: input.preview,
      triggerSource: "manual",
    })

    if (!delivery.ok) {
      return {
        data: null,
        error: delivery.error,
      }
    }

    const refreshed = await getWhatsappReminderPageData()

    let errorMessage: string | null = null

    if (delivery.data.status === AutomatedReminderRunStatus.FAILED) {
      errorMessage =
        delivery.data.failureCount &&
        delivery.data.failureCount !==
          (delivery.data.targetedRecipients ||
            delivery.data.reachableRecipients)
          ? "Reminder sent with some delivery failures"
          : "Failed to send reminder"
    }

    return {
      data: refreshed,
      error: errorMessage,
    }
  } catch (error) {
    console.error("Failed to trigger WhatsApp reminder", error)

    const message =
      error instanceof Error ? error.message : "Unable to trigger reminder"

    return {
      data: null,
      error: message,
    }
  }
}
