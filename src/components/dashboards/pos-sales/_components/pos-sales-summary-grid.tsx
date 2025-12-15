import { CreditCard, ShoppingBag, TrendingUp } from "lucide-react"

import type { POSSalesSummary } from "../_lib/types"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import {
  DashboardCard,
  DashboardOverviewCard,
} from "@/components/dashboards/dashboard-card"

interface POSSalesSummaryGridProps {
  summary: POSSalesSummary
}

export function POSSalesSummaryGrid({ summary }: POSSalesSummaryGridProps) {
  const cards = [
    {
      title: "Today's Sales",
      icon: ShoppingBag,
      data: summary.sales,
      formatStyle: "regular" as const,
    },
    {
      title: "Today's Revenue",
      icon: CreditCard,
      data: summary.revenue,
      formatStyle: "currency" as const,
    },
    {
      title: "Gross Profit",
      icon: TrendingUp,
      data: summary.grossProfit,
      formatStyle: "currency" as const,
    },
  ]

  return (
    <div className="grid gap-4 xl:grid-cols-4">
      {cards.map((card) => (
        <DashboardOverviewCard
          key={card.title}
          data={{
            value: card.data.value,
            percentageChange: card.data.change,
          }}
          title={card.title}
          period={summary.periodLabel}
          action={
            <Badge variant="outline" className="text-xs text-muted-foreground">
              {summary.comparisonLabel}
            </Badge>
          }
          icon={card.icon}
          formatStyle={card.formatStyle}
        />
      ))}
      <DashboardCard
        title="Outstanding Loans"
        period="Live"
        className="border-dashed"
        contentClassName="gap-4"
      >
        <div>
          <p className="text-3xl font-semibold">
            {formatPrice(summary.outstandingLoans.amount)}
          </p>
          <p className="text-sm text-muted-foreground">
            Across {summary.outstandingLoans.count} active loan(s)
          </p>
        </div>
        <Separator />
        <p className="text-sm text-muted-foreground">
          Keep a close eye on unpaid loans to maintain cash flow. Mark returns
          or repayments as soon as they are processed.
        </p>
      </DashboardCard>
    </div>
  )
}
