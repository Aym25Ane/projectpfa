import "dotenv/config"

import { db } from "@/lib/prisma"
import { enqueueWhatsappReminderJob } from "@/lib/queues/whatsapp-reminder-queue"

async function main() {
  const reminder = await db.automatedReminder.findFirst()

  if (!reminder) {
    console.error(
      "No automated reminder found. Create one in the admin UI first."
    )
    process.exitCode = 1
    return
  }

  const job = await enqueueWhatsappReminderJob({
    reminderId: reminder.id,
    initiatedByUserId: reminder.updatedById ?? reminder.createdById,
    triggerSource: "manual",
    scheduledFor: new Date().toISOString(),
    preview: {
      intro: "Test reminder intro",
      productCount: 1,
      products: [
        {
          content: "Test product message",
        },
      ],
    },
  })

  console.log("Queued WhatsApp reminder job", job.id)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
