import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { Wallet } from "lucide-react"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { db } from "@/lib/prisma"
import { Button } from "@/components/ui/button"
import { Shell } from "@/components/shell"

import { WithdrawalStats } from "./_components/withdrawal-stats"
import { WithdrawalHistoryTable } from "./_components/withdrawal-history-table"
import { RequestWithdrawalDialog } from "./_components/request-withdrawal-dialog"

export default async function SellerWithdrawalsPage() {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Check if user has seller role or is team member
  const userWithRoles = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      isTeamMemberAccount: true,
      userRoles: {
        select: {
          role: {
            select: { name: true },
          },
        },
      },
    },
  })

  const hasSellerRole = userWithRoles?.userRoles.some(
    (ur) => ur.role.name === "seller"
  )
  const isTeamMember = userWithRoles?.isTeamMemberAccount === true

  if (!hasSellerRole && !isTeamMember) {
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
