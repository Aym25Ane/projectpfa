import "dotenv/config"

import { db } from "@/lib/prisma"

async function main() {
  const runs = await db.automatedReminderRun.findMany({
    orderBy: { createdAt: "desc" },
    take: 5,
  })

  console.log(
    runs.map((run) => ({
      id: run.id,
      reminderId: run.reminderId,
      status: run.status,
      scheduledFor: run.scheduledFor,
      createdAt: run.createdAt,
      errorMessage: run.errorMessage,
    }))
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
