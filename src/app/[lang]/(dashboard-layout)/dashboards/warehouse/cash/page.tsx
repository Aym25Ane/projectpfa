import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { db } from "@/lib/prisma"

import type { DateRangePreset } from "@/components/dashboards/cash-management/_lib/types"
import {
  CashManagementDashboard,
  getCashDashboardData,
} from "@/components/dashboards/cash-management"
import { Shell } from "@/components/shell"

interface PageProps {
  searchParams: Promise<{ period?: string }>
}

export default async function CashManagementPage({ searchParams }: PageProps) {
  const { period } = await searchParams
  const currentPeriod = (period || "allTime") as DateRangePreset
  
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

  // Get cash management data with period filter
  const data = await getCashDashboardData(warehouse.id, currentPeriod)

  return (
    <Shell>
      <CashManagementDashboard
        warehouseId={warehouse.id}
        data={data}
        canWithdraw={true}
        canSetInitialBalance={false} // Only admin can set initial balance
        warehouseName={warehouse.name}
        currentPeriod={currentPeriod}
      />
    </Shell>
  )
}
