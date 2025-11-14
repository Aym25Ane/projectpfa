import "dotenv/config"

import { getSellerRecipients } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/queries"

async function main() {
  const recipients = await getSellerRecipients()
  console.log(recipients)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
