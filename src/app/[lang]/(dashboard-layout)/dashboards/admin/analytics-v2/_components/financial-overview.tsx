"use client"

import {
  Banknote,
  CircleDollarSign,
  Clock,
  CreditCard,
  TrendingUp,
  Wallet,
} from "lucide-react"

import type { FinancialOverview as FinancialOverviewType } from "../types"

import { KPICard } from "./kpi-card"

interface FinancialOverviewProps {
  data: FinancialOverviewType
}

export function FinancialOverview({ data }: FinancialOverviewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <CircleDollarSign className="size-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Financial Overview</h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KPICard
          title="Gross Merchandise Value"
          data={data.gmv}
          icon={TrendingUp}
          format="currency"
          iconColor="hsl(var(--chart-2))"
        />
        <KPICard
          title="Platform Profit"
          data={data.platformProfit}
          icon={Banknote}
          format="currency"
          iconColor="hsl(var(--chart-1))"
        />
        <KPICard
          title="Pending Withdrawals"
          data={data.pendingWithdrawals}
          icon={Clock}
          format="currency"
          iconColor="hsl(var(--chart-3))"
        />
        <KPICard
          title="Total Payouts"
          data={data.totalPayouts}
          icon={CreditCard}
          format="currency"
          iconColor="hsl(var(--chart-4))"
        />
        <KPICard
          title="Cash Collected"
          data={data.cashCollected}
          icon={Wallet}
          format="currency"
          iconColor="hsl(var(--chart-5))"
        />
        <KPICard
          title="Pending Cash"
          data={data.pendingCash}
          icon={Clock}
          format="currency"
          iconColor="hsl(var(--chart-3))"
        />
      </div>
    </div>
  )
}
