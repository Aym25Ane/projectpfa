import { Queue } from "bullmq"

import type {
  ReminderPreviewPayload,
  ReminderTargetingOptions,
  ReminderTriggerSource,
} from "@/types/reminders"

import { createRedisClient } from "@/lib/redis"

export const WHATSAPP_REMINDER_QUEUE_NAME =
  process.env.WHATSAPP_REMINDER_QUEUE_NAME?.trim() || "whatsapp-reminder"

export interface WhatsappReminderJobData {
  reminderId: string
  initiatedByUserId?: string | null
  preview?: ReminderPreviewPayload
  triggerSource: ReminderTriggerSource
  scheduledFor?: string
  targeting?: ReminderTargetingOptions
}

let queue: Queue<WhatsappReminderJobData> | null = null

export function getWhatsappReminderQueue(): Queue<WhatsappReminderJobData> | null {
  if (queue) {
    return queue
  }

  const connection = createRedisClient("whatsapp-reminder-queue")

  if (!connection) {
    return null
  }

  if (connection.status === "wait") {
    connection.connect().catch((error: unknown) => {
      console.error("Failed to connect Redis client for reminder queue", error)
    })
  }

  queue = new Queue<WhatsappReminderJobData>(WHATSAPP_REMINDER_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5_000,
      },
      removeOnComplete: 500,
      removeOnFail: 1_000,
    },
  })

  return queue
}

export async function enqueueWhatsappReminderJob(
  data: WhatsappReminderJobData
) {
  const reminderQueue = getWhatsappReminderQueue()

  if (!reminderQueue) {
    throw new Error(
      "WhatsApp reminder queue is not configured. Set REDIS_URL to enable queues."
    )
  }

  return reminderQueue.add("send", data, {
    removeOnComplete: 500,
    removeOnFail: 1_000,
  })
}
