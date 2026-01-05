import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"

import {
  CashManagementDashboard,
  getCashDashboardData,
} from "@/components/dashboards/cash-management"
import { Shell } from "@/components/shell"

export default async function CashManagementPage() {
  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get the warehouse managed by this user
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    select: {
      id: true,
      name: true,
    },
  })

  if (!warehouse) {
    redirect("/dashboards/warehouse/no-warehouse")
  }

  // Get cash management data
  const data = await getCashDashboardData(warehouse.id)

  return (
    <Shell>
      <CashManagementDashboard
        warehouseId={warehouse.id}
        data={data}
        canWithdraw={true}
        canSetInitialBalance={false} // Only admin can set initial balance
        warehouseName={warehouse.name}
      />
    </Shell>
  )
}
