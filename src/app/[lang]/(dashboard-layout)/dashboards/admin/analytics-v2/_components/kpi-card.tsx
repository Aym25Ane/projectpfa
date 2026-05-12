"use client"

import { TrendingDown, TrendingUp } from "lucide-react"

import type { LucideIcon } from "lucide-react"
import type { KPIData } from "../types"

import { cn } from "@/lib/utils"

import { Card, CardContent } from "@/components/ui/card"

interface KPICardProps {
  title: string
  data: KPIData
  icon: LucideIcon
  format?: "currency" | "number" | "percent" | "days"
  className?: string
  iconColor?: string
}

function formatValue(value: number, format: KPICardProps["format"]): string {
  switch (format) {
    case "currency":
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "MAD",
        notation: value >= 1000000 ? "compact" : "standard",
        maximumFractionDigits: value >= 1000000 ? 1 : 0,
      }).format(value)
    case "percent":
      return `${value.toFixed(1)}%`
    case "days":
      return `${value.toFixed(1)} days`
    default:
      return new Intl.NumberFormat("en-US", {
        notation: value >= 10000 ? "compact" : "standard",
        maximumFractionDigits: 1,
      }).format(value)
  }
}

export function KPICard({
  title,
  data,
  icon: Icon,
  format = "number",
  className,
  iconColor,
}: KPICardProps) {
  const isPositive = data.percentageChange >= 0
  const isGoodTrend = data.trend === "up" ? isPositive : !isPositive

  return (
    <Card className={cn("relative overflow-hidden", className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold tracking-tight">
              {formatValue(data.value, format)}
            </p>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium",
                  isGoodTrend
                    ? "bg-[var(--kpi-success-bg)] text-[var(--kpi-success-text)]"
                    : "bg-[var(--kpi-danger-bg)] text-[var(--kpi-danger-text)]"
                )}
              >
                {isPositive ? (
                  <TrendingUp className="size-3" />
                ) : (
                  <TrendingDown className="size-3" />
                )}
                {isPositive ? "+" : ""}
                {data.percentageChange.toFixed(1)}%
              </span>
              <span className="text-xs text-muted-foreground">vs last period</span>
            </div>
          </div>
          <div
            className={cn(
              "rounded-lg p-2.5",
              iconColor ? "" : "bg-primary/10"
            )}
            style={iconColor ? { backgroundColor: `${iconColor}15` } : undefined}
          >
            <Icon
              className="size-5"
              style={iconColor ? { color: iconColor } : undefined}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
