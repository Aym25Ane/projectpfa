import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { Wallet } from "lucide-react"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { Button } from "@/components/ui/button"
import { RequestWithdrawalDialog } from "./_components/request-withdrawal-dialog"
import { WithdrawalHistoryTable } from "./_components/withdrawal-history-table"
import { WithdrawalStats } from "./_components/withdrawal-stats"
import { Shell } from "@/components/shell"

export default async function SellerWithdrawalsPage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Check if user has seller dashboard access or is a team member
  const [hasSellerAccess, userInfo] = await Promise.all([
    hasPermission(session.user.id, "dashboard:seller:access"),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { isTeamMemberAccount: true },
    }),
  ])
  const isTeamMember = userInfo?.isTeamMemberAccount === true

  if (!hasSellerAccess && !isTeamMember) {
    redirect("/dashboards/seller/no-access")
  }

  // Get available benefits summary for the dialog
  const availableSummary = await db.orderBenefit.aggregate({
    where: {
      sellerId: effectiveSellerId,
      withdrawalStatus: "AVAILABLE",
      isVoided: false,
    },
    _sum: { benefitAmount: true },
    _count: true,
  })

  const availableAmount = availableSummary._sum.benefitAmount ?? 0
  const availableCount = availableSummary._count

  return (
    <Shell className="gap-6">
      <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            My Benefits & Withdrawals
          </h1>
          <p className="text-muted-foreground">
            Track your earnings and request withdrawals for completed orders
          </p>
        </div>
        <RequestWithdrawalDialog
          availableAmount={availableAmount}
          availableCount={availableCount}
        >
          <Button disabled={availableCount === 0}>
            <Wallet className="mr-2 h-4 w-4" />
            Request Withdrawal
          </Button>
        </RequestWithdrawalDialog>
      </div>

      <WithdrawalStats />

      <WithdrawalHistoryTable />
    </Shell>
  )
}
