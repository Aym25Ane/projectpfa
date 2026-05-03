"use client"

import type { CSSProperties } from "react"
import type { LucideIcon } from "lucide-react"
import type { DashboardStats, RevenueChartData } from "../types"

import {
  CheckCircle2,
  Clock,
  DollarSign,
  Minus,
  Package,
  RotateCcw,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
  XCircle,
} from "lucide-react"

import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

type KpiVariant = "success" | "danger" | "warning" | "info" | "neutral"

interface DashboardStatsCardsProps {
  stats: DashboardStats
  chartData: RevenueChartData[]
  dictionary: {
    cards: {
      totalOrders: { title: string }
      totalRevenue: { title: string }
      totalNetBenefit: { title: string }
      deliveryRate: { title: string }
      notConfirmed: { title: string }
      processing: { title: string }
      waitingPickup: { title: string }
      inDelivery: { title: string }
      completed: { title: string }
      returned: { title: string }
      cancelled: { title: string }
      withdrawnOrders: { title: string }
      notWithdrawnOrders: { title: string }
    }
    sections: {
      performance: string
      orderStatus: string
      withdrawals: string
    }
    vsLastPeriod: string
  }
}

interface KpiCardProps {
  label: string
  value: string
  icon: LucideIcon
  variant?: KpiVariant
  trend?: number
  size?: "lg" | "md"
  sparklineData?: number[]
  showProgressRing?: boolean
  progressMax?: number
  footerLabel?: string
}

interface StatusCardProps {
  label: string
  value: number
  icon: LucideIcon
  variant: KpiVariant
}

const KPI_VARIANTS: Record<
  KpiVariant,
  {
    card: string
    icon: string
    value: string
    sparkline: string
    surface: string
  }
> = {
  success: {
    card: "border-[var(--kpi-success-bg)] bg-[var(--kpi-success-bg)]",
    icon: "bg-white/70 text-[var(--kpi-success)] dark:bg-white/10",
    value: "text-[var(--kpi-success-text)]",
    sparkline: "var(--kpi-success)",
    surface: "var(--kpi-success-bg)",
  },
  danger: {
    card: "border-[var(--kpi-danger-bg)] bg-[var(--kpi-danger-bg)]",
    icon: "bg-white/70 text-[var(--kpi-danger)] dark:bg-white/10",
    value: "text-[var(--kpi-danger-text)]",
    sparkline: "var(--kpi-danger)",
    surface: "var(--kpi-danger-bg)",
  },
  warning: {
    card: "border-[var(--kpi-warning-bg)] bg-[var(--kpi-warning-bg)]",
    icon: "bg-white/70 text-[var(--kpi-warning)] dark:bg-white/10",
    value: "text-[var(--kpi-warning-text)]",
    sparkline: "var(--kpi-warning)",
    surface: "var(--kpi-warning-bg)",
  },
  info: {
    card: "border-[var(--kpi-info-bg)] bg-[var(--kpi-info-bg)]",
    icon: "bg-white/70 text-[var(--kpi-info)] dark:bg-white/10",
    value: "text-[var(--kpi-info-text)]",
    sparkline: "var(--kpi-info)",
    surface: "var(--kpi-info-bg)",
  },
  neutral: {
    card: "border-border bg-card",
    icon: "bg-muted text-muted-foreground",
    value: "text-foreground",
    sparkline: "var(--muted-foreground)",
    surface: "hsl(var(--card))",
  },
}

function buildSparklinePaths(
  data: number[],
  width: number,
  height: number,
  strokeWidth: number
) {
  const padding = strokeWidth
  const chartWidth = width - padding * 2
  const chartHeight = height - padding * 2
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1

  const points = data.map((value, index) => ({
    x: padding + (index / (data.length - 1)) * chartWidth,
    y: padding + chartHeight - ((value - min) / range) * chartHeight,
  }))

  let linePath = `M ${points[0].x} ${points[0].y}`

  for (let i = 0; i < points.length - 1; i += 1) {
    const current = points[i]
    const next = points[i + 1]
    const midX = (current.x + next.x) / 2

    linePath += ` C ${midX} ${current.y}, ${midX} ${next.y}, ${next.x} ${next.y}`
  }

  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]
  const areaPath = `${linePath} L ${lastPoint.x} ${height} L ${firstPoint.x} ${height} Z`

  return { linePath, areaPath }
}

function SparklineChart({
  data,
  color,
  className,
}: {
  data: number[]
  color: string
  className?: string
}) {
  const width = 100
  const height = 28
  const strokeWidth = 2

  if (data.length < 2) {
    return null
  }

  const { linePath, areaPath } = buildSparklinePaths(
    data,
    width,
    height,
    strokeWidth
  )

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
      className={className}
    >
      <path d={areaPath} fill={color} fillOpacity={0.15} />
      <path
        d={linePath}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ProgressRing({
  value,
  max = 100,
  size = 48,
  strokeWidth = 4,
  color,
}: {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  color: string
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = radius * 2 * Math.PI
  const normalizedValue = Math.min(Math.max(value, 0), max)
  const percentage = (normalizedValue / max) * 100
  const strokeDashoffset = circumference - (percentage / 100) * circumference

  return (
    <div style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 transform"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
    </div>
  )
}

function KpiCard({
  label,
  value,
  icon: Icon,
  variant = "neutral",
  trend,
  size = "md",
  sparklineData,
  showProgressRing = false,
  progressMax = 100,
  footerLabel,
}: KpiCardProps) {
  const styles = KPI_VARIANTS[variant]
  const TrendIcon =
    trend === undefined || trend === 0 ? Minus : trend > 0 ? TrendingUp : TrendingDown

  const trendColor =
    trend === undefined || trend === 0
      ? "text-muted-foreground"
      : trend > 0
        ? "text-[var(--kpi-success)]"
        : "text-[var(--kpi-danger)]"

  return (
    <div
      className={cn(
        "group relative flex flex-col gap-3 rounded-2xl border p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg",
        styles.card
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </p>
        <div
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-110",
            styles.icon
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        {showProgressRing ? (
          <ProgressRing
            value={Number.parseFloat(value) || 0}
            max={progressMax}
            color={styles.sparkline}
          />
        ) : null}

        <p
          className={cn(
            "font-bold leading-none tabular-nums",
            size === "lg" ? "text-3xl" : "text-2xl",
            styles.value
          )}
        >
          {value}
        </p>
      </div>

      {sparklineData && sparklineData.length > 1 ? (
        <div className="mt-auto">
          <SparklineChart data={sparklineData} color={styles.sparkline} />
        </div>
      ) : null}

      {trend !== undefined ? (
        <div className={cn("flex items-center gap-1 text-xs font-medium", trendColor)}>
          <TrendIcon className="h-3.5 w-3.5" />
          <span>
            {trend > 0 ? "+" : ""}
            {trend.toFixed(0)}%
          </span>
          {footerLabel ? (
            <span className="font-normal text-muted-foreground">{footerLabel}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function StatusCard({ label, value, icon: Icon, variant }: StatusCardProps) {
  const styles = KPI_VARIANTS[variant]

  return (
    <div
      className="group flex flex-col items-center gap-2 rounded-2xl border p-4 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
      style={
        {
          backgroundColor: styles.surface,
          borderColor:
            variant === "neutral" ? "hsl(var(--border))" : styles.surface,
        } as CSSProperties
      }
    >
      <div
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-xl transition-transform group-hover:scale-110",
          variant === "neutral" ? "bg-muted" : "bg-white/60 dark:bg-white/10"
        )}
      >
        <Icon className={cn("h-5 w-5", styles.value)} strokeWidth={1.8} />
      </div>
      <p className={cn("text-2xl font-bold leading-none tabular-nums", styles.value)}>
        {value.toLocaleString()}
      </p>
      <p className="text-xs font-medium leading-tight text-muted-foreground">{label}</p>
    </div>
  )
}

export function DashboardStatsCards({
  stats,
  chartData,
  dictionary,
}: DashboardStatsCardsProps) {
  const revenueSparkline = chartData.map((item) => item.revenue)
  const ordersSparkline = chartData.map((item) => item.orders)
  const benefitsSparkline = chartData.map((item) => item.benefits)

  const deliveryRateVariant: KpiVariant =
    stats.deliveryRate >= 70
      ? "success"
      : stats.deliveryRate >= 50
        ? "warning"
        : "danger"

  const orderStatusCards: StatusCardProps[] = [
    {
      label: dictionary.cards.notConfirmed.title,
      value: stats.notConfirmedOrders,
      icon: Clock,
      variant: stats.notConfirmedOrders > 0 ? "warning" : "neutral",
    },
    {
      label: dictionary.cards.processing.title,
      value: stats.processingOrders,
      icon: Package,
      variant: stats.processingOrders > 0 ? "info" : "neutral",
    },
    {
      label: dictionary.cards.waitingPickup.title,
      value: stats.waitingPickupOrders,
      icon: Clock,
      variant: stats.waitingPickupOrders > 0 ? "warning" : "neutral",
    },
    {
      label: dictionary.cards.inDelivery.title,
      value: stats.inDeliveryOrders,
      icon: Truck,
      variant: stats.inDeliveryOrders > 0 ? "info" : "neutral",
    },
    {
      label: dictionary.cards.completed.title,
      value: stats.completedOrders,
      icon: CheckCircle2,
      variant: "success",
    },
    {
      label: dictionary.cards.returned.title,
      value: stats.returnedOrders,
      icon: RotateCcw,
      variant: stats.returnedOrders > 0 ? "danger" : "neutral",
    },
    {
      label: dictionary.cards.cancelled.title,
      value: stats.cancelledOrders,
      icon: XCircle,
      variant: stats.cancelledOrders > 0 ? "danger" : "neutral",
    },
  ]

  return (
    <div className="space-y-6">
      <section aria-label={dictionary.sections.performance}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {dictionary.sections.performance}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label={dictionary.cards.totalRevenue.title}
            value={formatPrice(stats.totalRevenue)}
            icon={DollarSign}
            variant="success"
            trend={stats.revenueChange}
            size="lg"
            sparklineData={revenueSparkline}
            footerLabel={dictionary.vsLastPeriod}
          />
          <KpiCard
            label={dictionary.cards.totalOrders.title}
            value={stats.totalOrders.toLocaleString()}
            icon={ShoppingCart}
            variant="info"
            trend={stats.ordersChange}
            size="lg"
            sparklineData={ordersSparkline}
            footerLabel={dictionary.vsLastPeriod}
          />
          <KpiCard
            label={dictionary.cards.totalNetBenefit.title}
            value={formatPrice(stats.totalNetBenefit)}
            icon={Wallet}
            variant="neutral"
            size="lg"
            sparklineData={benefitsSparkline}
          />
          <KpiCard
            label={dictionary.cards.deliveryRate.title}
            value={`${stats.deliveryRate.toFixed(0)}%`}
            icon={CheckCircle2}
            variant={deliveryRateVariant}
            size="lg"
            showProgressRing
            progressMax={100}
          />
        </div>
      </section>

      <section aria-label={dictionary.sections.orderStatus}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {dictionary.sections.orderStatus}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {orderStatusCards.map((card) => (
            <StatusCard key={card.label} {...card} />
          ))}
        </div>
      </section>

      <section aria-label={dictionary.sections.withdrawals}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {dictionary.sections.withdrawals}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <KpiCard
            label={dictionary.cards.withdrawnOrders.title}
            value={stats.withdrawnOrdersCount.toLocaleString()}
            icon={Wallet}
            variant="success"
          />
          <KpiCard
            label={dictionary.cards.notWithdrawnOrders.title}
            value={stats.notWithdrawnOrdersCount.toLocaleString()}
            icon={Clock}
            variant="warning"
          />
        </div>
      </section>
    </div>
  )
}
