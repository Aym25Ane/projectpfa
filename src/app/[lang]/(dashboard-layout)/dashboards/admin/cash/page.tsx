import { db } from "@/lib/prisma"

import { AdminCashManagement } from "@/components/dashboards/cash-management"
import { Shell } from "@/components/shell"

export default async function AdminCashManagementPage() {
  // Get all active warehouses
  const warehouses = await db.warehouse.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      city: true,
    },
    orderBy: { name: "asc" },
  })

  return (
    <Shell>
      <AdminCashManagement warehouses={warehouses} />
    </Shell>
  )
}
