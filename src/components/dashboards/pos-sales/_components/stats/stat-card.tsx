"use client"

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

import { Card, CardContent } from "@/components/ui/card"

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  change?: number
  icon?: ReactNode
  className?: string
  valueClassName?: string
  comparisonLabel?: string
}

export function StatCard({
  title,
  value,
  subtitle,
  change,
  icon,
  className,
  valueClassName,
  comparisonLabel,
}: StatCardProps) {
  const isPositive = change && change > 0
  const isNegative = change && change < 0

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              {title}
            </p>
            <p
              className={cn(
                "text-2xl sm:text-3xl font-bold tracking-tight",
                valueClassName
              )}
            >
              {value}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
            {change !== undefined && (
              <div className="flex items-center gap-1 pt-1">
                <span
                  className={cn(
                    "text-xs font-medium",
                    isPositive && "text-green-600",
                    isNegative && "text-red-600",
                    !isPositive && !isNegative && "text-muted-foreground"
                  )}
                >
                  {isPositive && "+"}
                  {(change * 100).toFixed(1)}%
                </span>
                <span className="text-xs text-muted-foreground">
                  {comparisonLabel}
                </span>
              </div>
            )}
          </div>
          {icon && (
            <div className="rounded-full p-2 bg-primary/10 text-primary">
              {icon}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
