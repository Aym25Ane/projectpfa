import { CreditCard, Layers } from "lucide-react"

import { formatPercent } from "@/lib/utils"

import { Progress } from "@/components/ui/progress"
import { DashboardCard } from "@/components/dashboards/dashboard-card"

interface POSSalesBreakdownCardsProps {
  statusCounts: Record<string, number>
  paymentMethodCounts: Record<string, number>
}

function DistributionRow({
  label,
  value,
  percentage,
  accent,
}: {
  label: string
  value: number
  percentage: number
  accent: string
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-sm font-medium">
        <span>{label}</span>
        <span className="text-muted-foreground">{value}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className={`h-2 w-2 rounded-full ${accent}`} aria-hidden />
        <Progress value={percentage * 100} className="h-2" />
        <span className="text-xs text-muted-foreground">
          {formatPercent(percentage)}
        </span>
      </div>
    </div>
  )
}

export function POSSalesBreakdownCards({
  statusCounts,
  paymentMethodCounts,
}: POSSalesBreakdownCardsProps) {
  const totalStatus = Object.values(statusCounts).reduce(
    (acc, value) => acc + value,
    0
  )
  const totalPayment = Object.values(paymentMethodCounts).reduce(
    (acc, value) => acc + value,
    0
  )

  const statusConfig = [
    { key: "COMPLETED", label: "Completed", accent: "bg-emerald-500" },
    { key: "RETURNED", label: "Returned", accent: "bg-rose-500" },
  ]

  const paymentConfig = [
    { key: "CASH", label: "Cash", accent: "bg-emerald-500" },
    { key: "CARD", label: "Card", accent: "bg-blue-500" },
    { key: "BANK_TRANSFER", label: "Bank Transfer", accent: "bg-purple-500" },
    { key: "MOBILE_PAYMENT", label: "Mobile", accent: "bg-indigo-500" },
    { key: "LOAN", label: "Loan", accent: "bg-amber-500" },
  ]

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <DashboardCard
        title="Status breakdown"
        period="Last 24 hours"
        action={<Layers className="size-4 text-muted-foreground" />}
        contentClassName="gap-4"
      >
        {statusConfig.map((status) => {
          const value = statusCounts[status.key] ?? 0
          const percentage = totalStatus === 0 ? 0 : value / totalStatus
          return (
            <DistributionRow
              key={status.key}
              label={status.label}
              value={value}
              percentage={percentage}
              accent={status.accent}
            />
          )
        })}
      </DashboardCard>
      <DashboardCard
        title="Payment mix"
        period="Last 24 hours"
        action={<CreditCard className="size-4 text-muted-foreground" />}
        contentClassName="gap-4"
      >
        {paymentConfig.map((method) => {
          const value = paymentMethodCounts[method.key] ?? 0
          const percentage = totalPayment === 0 ? 0 : value / totalPayment
          return (
            <DistributionRow
              key={method.key}
              label={method.label}
              value={value}
              percentage={percentage}
              accent={method.accent}
            />
          )
        })}
      </DashboardCard>
    </div>
  )
}
