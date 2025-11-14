import { executeWhatsappReminderRun } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/reminder-delivery"
import { Worker } from "bullmq"

import type { WhatsappReminderJobData } from "@/lib/queues/whatsapp-reminder-queue"
import type { Job } from "bullmq"

import { WHATSAPP_REMINDER_QUEUE_NAME } from "@/lib/queues/whatsapp-reminder-queue"
import { createRedisClient } from "@/lib/redis"

const concurrency = Number.parseInt(
  process.env.WHATSAPP_REMINDER_WORKER_CONCURRENCY ?? "5",
  10
)

const redis = createRedisClient("whatsapp-reminder-worker")

if (!redis) {
  throw new Error(
    "REDIS_URL is not configured. Unable to start reminder worker."
  )
}

if (redis.status === "wait") {
  redis.connect().catch((error: unknown) => {
    console.error("Failed to connect Redis client for reminder worker", error)
  })
}

const worker = new Worker<WhatsappReminderJobData>(
  WHATSAPP_REMINDER_QUEUE_NAME,
  async (job: Job<WhatsappReminderJobData>) => {
    const result = await executeWhatsappReminderRun({
      reminderId: job.data.reminderId,
      initiatedByUserId: job.data.initiatedByUserId,
      preview: job.data.preview,
      triggerSource: job.data.triggerSource,
      scheduledFor: job.data.scheduledFor
        ? new Date(job.data.scheduledFor)
        : undefined,
      targeting: job.data.targeting,
    })

    if (!result.ok) {
      throw new Error(result.error)
    }

    return result.data
  },
  {
    connection: redis,
    concurrency: Number.isNaN(concurrency) ? 5 : concurrency,
  }
)

worker.on("completed", (job: Job<WhatsappReminderJobData>, result: unknown) => {
  console.info(
    `[WhatsappReminderWorker] Completed job ${job.id} for reminder ${job.data.reminderId}`,
    result
  )
})

worker.on(
  "failed",
  (job: Job<WhatsappReminderJobData> | undefined, error: unknown) => {
    console.error(
      `[WhatsappReminderWorker] Failed job ${job?.id} for reminder ${job?.data.reminderId}`,
      error
    )
  }
)
