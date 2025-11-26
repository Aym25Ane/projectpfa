import "dotenv/config"

import { getSellerRecipients } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/queries"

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

  const recipients = await getSellerRecipients()
  const target = recipients.find((recipient) => {
    const digits = (recipient.phone || "").replace(/\D/g, "")
    return digits.endsWith("212708489703")
  })

  if (!target) {
    console.error("Target seller +212708489703 not found among recipients.")
    process.exitCode = 1
    return
  }

  const job = await enqueueWhatsappReminderJob({
    reminderId: reminder.id,
    initiatedByUserId: reminder.updatedById ?? reminder.createdById,
    triggerSource: "manual",
    scheduledFor: new Date().toISOString(),
    targeting: {
      recipientIds: [target.id],
    },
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
