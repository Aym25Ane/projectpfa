import { AutomatedReminderRunStatus } from "@prisma/client"

import type {
  ReminderPreviewPayload,
  ReminderTargetingOptions,
  ReminderTriggerSource,
} from "@/types/reminders"
import type { Prisma } from "@prisma/client"

import { db } from "@/lib/prisma"
import {
  sendWhatsAppImageMessage,
  sendWhatsAppTextMessage,
} from "@/lib/whatsapp/messages"

import { getSellerRecipients } from "./queries"

interface ReminderDeliveryOptions {
  reminderId: string
  initiatedByUserId?: string | null
  preview?: ReminderPreviewPayload
  triggerSource: ReminderTriggerSource
  scheduledFor?: Date
  targeting?: ReminderTargetingOptions
}

interface ReminderDeliverySuccess {
  runId: string
  status: AutomatedReminderRunStatus
  totalRecipients: number
  reachableRecipients: number
  targetedRecipients: number
  failureCount: number
  failedRecipientIds: string[]
}

export type ReminderDeliveryResult =
  | {
      ok: true
      data: ReminderDeliverySuccess
    }
  | {
      ok: false
      error: string
    }

export async function executeWhatsappReminderRun(
  options: ReminderDeliveryOptions
): Promise<ReminderDeliveryResult> {
  const reminder = await db.automatedReminder.findUnique({
    where: { id: options.reminderId },
  })

  if (!reminder) {
    return {
      ok: false,
      error: "Reminder not found",
    }
  }

  const accessToken = process.env.WHATSAPP_API_TOKEN
  const phoneNumberId =
    reminder.whatsAppGroupId?.trim() || process.env.WHATSAPP_PHONE_NUMBER_ID
  const apiVersion = process.env.WHATSAPP_API_VERSION ?? "v22.0"

  if (!accessToken || !phoneNumberId) {
    return {
      ok: false,
      error:
        "WhatsApp API credentials are not configured. Check WHATSAPP_API_TOKEN and the sender phone number ID.",
    }
  }

  const preview = options.preview

  if (!preview) {
    return {
      ok: false,
      error: "Reminder preview payload is required to send messages.",
    }
  }

  const recipients = await getSellerRecipients()
  const reachableRecipients = recipients
    .map((recipient) => ({
      ...recipient,
      formattedPhone: normalisePhoneNumber(
        recipient.whatsappNumber || recipient.phone || recipient.secondaryPhone
      ),
    }))
    .filter((recipient) => recipient.formattedPhone)

  const filteredRecipients = options.targeting?.recipientIds?.length
    ? reachableRecipients.filter((recipient) =>
        options.targeting?.recipientIds?.includes(recipient.id)
      )
    : reachableRecipients

  if (filteredRecipients.length === 0) {
    return {
      ok: false,
      error: options.targeting?.recipientIds?.length
        ? "No targeted sellers matched or have valid WhatsApp numbers."
        : "No sellers with a valid WhatsApp phone number are available.",
    }
  }

  if (reachableRecipients.length === 0) {
    return {
      ok: false,
      error: "No sellers with a valid WhatsApp phone number are available.",
    }
  }

  const intro = preview.intro?.trim()
  const productMessages = preview.products ?? []
  const failedRecipients: Array<{ id: string; reason: string }> = []

  for (const recipient of filteredRecipients) {
    const to = recipient.formattedPhone as string

    if (intro) {
      const introResult = await sendWhatsAppTextMessage({
        accessToken,
        apiVersion,
        phoneNumberId,
        to,
        body: intro,
      })

      if (!introResult.ok) {
        failedRecipients.push({ id: recipient.id, reason: introResult.error })
        continue
      }
    }

    for (const productMessage of productMessages) {
      const caption = productMessage.content?.trim() ?? ""
      const imageUrl = productMessage.imageUrl?.trim()

      if (!caption && !imageUrl) {
        continue
      }

      const result = imageUrl
        ? await sendWhatsAppImageMessage({
            accessToken,
            apiVersion,
            phoneNumberId,
            to,
            imageUrl,
            caption,
          })
        : await sendWhatsAppTextMessage({
            accessToken,
            apiVersion,
            phoneNumberId,
            to,
            body: caption,
          })

      if (!result.ok) {
        failedRecipients.push({ id: recipient.id, reason: result.error })
        break
      }
    }
  }

  const now = new Date()
  const scheduledFor = options.scheduledFor ?? now

  const failures = failedRecipients.length

  const payloadSnapshot = JSON.parse(
    JSON.stringify({
      triggerSource: options.triggerSource,
      preview,
      recipientSummary: {
        total: recipients.length,
        reachable: reachableRecipients.length,
        targeted: filteredRecipients.length,
        failed: failures,
      },
      targeting: options.targeting ?? null,
      failedRecipients,
    })
  ) as Prisma.InputJsonValue

  const status =
    failures === filteredRecipients.length
      ? AutomatedReminderRunStatus.FAILED
      : failures > 0
        ? AutomatedReminderRunStatus.FAILED
        : AutomatedReminderRunStatus.SUCCESS

  const errorMessage = failures ? `Failed for ${failures} seller(s).` : null

  let runId: string | null = null

  await db.$transaction(async (tx) => {
    const run = await tx.automatedReminderRun.create({
      data: {
        reminderId: reminder.id,
        scheduledFor,
        startedAt: now,
        finishedAt: now,
        status,
        productCount: preview.productCount ?? null,
        payloadSnapshot,
        errorMessage,
      },
    })

    runId = run.id

    const updateData: {
      lastRunAt: Date
      updatedById?: string | null
    } = {
      lastRunAt: now,
    }

    if (options.initiatedByUserId) {
      updateData.updatedById = options.initiatedByUserId
    }

    await tx.automatedReminder.update({
      where: { id: reminder.id },
      data: updateData,
    })
  })

  if (failures) {
    console.warn(
      "WhatsApp reminder send failures",
      JSON.stringify(failedRecipients, null, 2)
    )
  }

  return {
    ok: true,
    data: {
      runId: runId!,
      status,
      totalRecipients: recipients.length,
      reachableRecipients: reachableRecipients.length,
      targetedRecipients: filteredRecipients.length,
      failureCount: failures,
      failedRecipientIds: failedRecipients.map((recipient) => recipient.id),
    },
  }
}

function normalisePhoneNumber(value?: string | null) {
  if (!value) {
    return null
  }

  const digits = value.replace(/\D/g, "")

  if (!digits) {
    return null
  }

  const trimmed = digits.startsWith("00") ? digits.slice(2) : digits

  return trimmed.length >= 6 ? trimmed : null
}
