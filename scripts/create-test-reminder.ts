import "dotenv/config"

import { WHATSAPP_REMINDER_TYPE } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/queries"

import { db } from "@/lib/prisma"

async function main() {
  const reminder = await db.automatedReminder.findFirst({
    where: { type: WHATSAPP_REMINDER_TYPE },
  })

  if (reminder) {
    console.log("Reminder already exists:", reminder.id)
    return
  }

  const user = await db.user.findFirst()

  if (!user) {
    throw new Error("No user found to own the reminder")
  }

  const created = await db.automatedReminder.create({
    data: {
      name: "Test WhatsApp Reminder",
      description: "Created automatically for local testing",
      whatsAppGroupId: process.env.WHATSAPP_PHONE_NUMBER_ID || "test-group",
      sendTimeUtc: "09:00",
      timezone: "Africa/Casablanca",
      skipWeekends: false,
      introText: "Daily stock reminder",
      createdById: user.id,
      updatedById: user.id,
    },
  })

  console.log("Created reminder:", created.id)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
