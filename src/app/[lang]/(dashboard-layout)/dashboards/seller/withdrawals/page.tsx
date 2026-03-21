import * as React from "react"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { Wallet } from "lucide-react"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"
import { hasPermission } from "@/lib/rbac"

import { Button } from "@/components/ui/button"
import { RequestWithdrawalDialog } from "./_components/request-withdrawal-dialog"
import { WithdrawalHistoryTable } from "./_components/withdrawal-history-table"
import { WithdrawalStats } from "./_components/withdrawal-stats"
import { Shell } from "@/components/shell"

interface SellerWithdrawalsPageProps {
  params: Promise<{ lang: string }>
}

export default async function SellerWithdrawalsPage({
  params,
}: SellerWithdrawalsPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.sellerDashboard.withdrawals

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
  const [availableSummary, pendingLiability] = await Promise.all([
    db.orderBenefit.aggregate({
      where: {
        sellerId: effectiveSellerId,
        withdrawalStatus: "AVAILABLE",
        isVoided: false,
      },
      _sum: { benefitAmount: true },
      _count: true,
    }),
    db.sellerLiabilityCharge.aggregate({
      where: {
        sellerId: effectiveSellerId,
        status: "PENDING",
        withdrawalId: null,
      },
      _sum: { amount: true },
      _count: true,
    }),
  ])

  const grossAvailableAmount = availableSummary._sum.benefitAmount ?? 0
  const liabilityDeductionAmount = pendingLiability._sum.amount ?? 0
  const availableAmount = grossAvailableAmount - liabilityDeductionAmount
  const availableCount = availableSummary._count

  return (
    <Shell className="w-full min-w-0 gap-3 overflow-x-hidden !items-stretch sm:gap-6">
      <div className="flex w-full flex-col space-y-2 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight sm:text-2xl">
            {t.pageTitle}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {t.pageDescription}
          </p>
        </div>
        <div className="shrink-0">
          <RequestWithdrawalDialog
            availableAmount={availableAmount}
            grossAvailableAmount={grossAvailableAmount}
            liabilityDeductionAmount={liabilityDeductionAmount}
            liabilityCount={pendingLiability._count}
            availableCount={availableCount}
            dictionary={dictionary}
          >
            <Button disabled={availableCount === 0}>
              <Wallet className="mr-2 h-4 w-4" />
              {t.requestNew}
            </Button>
          </RequestWithdrawalDialog>
        </div>
      </div>

      <div className="w-full min-w-0">
        <WithdrawalStats dictionary={dictionary} />
      </div>

      <div className="w-full min-w-0">
        <WithdrawalHistoryTable
          dictionary={dictionary}
          availableAmount={availableAmount}
          grossAvailableAmount={grossAvailableAmount}
          liabilityDeductionAmount={liabilityDeductionAmount}
          liabilityCount={pendingLiability._count}
          availableCount={availableCount}
        />
      </div>
    </Shell>
  )
}
