"use client"

import Link from "next/link"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { DashboardStats } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface SellerInsightsPanelProps {
  stats: DashboardStats
  labels: SellerDashboardDictionary["insightsPanel"]
  locale: LocaleType
}

export function SellerInsightsPanel({
  stats,
  labels,
  locale,
}: SellerInsightsPanelProps) {
  const totalOrders = Math.max(stats.totalOrders, 1)
  const confirmationBacklog = stats.notConfirmedOrders + stats.processingOrders
  const deliveryFollowup =
    stats.deliveryStats.noAnswer + stats.deliveryStats.postponed
  const riskOrders = stats.returnedOrders + stats.cancelledOrders

  const priorities = [
    {
      key: "confirmationBacklog",
      title: labels.rows.confirmationBacklog.title,
      hint: labels.rows.confirmationBacklog.hint,
      value: confirmationBacklog,
      href: ensureLocalizedPathname("/dashboards/seller/orders", locale),
      actionLabel: labels.actions.reviewOrders,
    },
    {
      key: "deliveryFollowup",
      title: labels.rows.deliveryFollowup.title,
      hint: labels.rows.deliveryFollowup.hint,
      value: deliveryFollowup,
      href: ensureLocalizedPathname("/dashboards/seller/delivery", locale),
      actionLabel: labels.actions.openDelivery,
    },
    {
      key: "riskOrders",
      title: labels.rows.riskOrders.title,
      hint: labels.rows.riskOrders.hint,
      value: riskOrders,
      href: ensureLocalizedPathname("/dashboards/seller/reports", locale),
      actionLabel: labels.actions.viewReports,
    },
  ]

  const stuckRate =
    (deliveryFollowup /
      Math.max(stats.inDeliveryOrders + deliveryFollowup, 1)) *
    100
  const riskRate =
    (riskOrders / Math.max(stats.completedOrders + riskOrders, 1)) * 100

  const healthStatus =
    stuckRate >= 35 || riskRate >= 30
      ? labels.pipelineHealth.critical
      : stuckRate >= 20 || riskRate >= 18
        ? labels.pipelineHealth.watch
        : labels.pipelineHealth.healthy

  const healthClass =
    healthStatus === labels.pipelineHealth.critical
      ? "text-red-700 bg-red-100 border-red-200 dark:text-red-300 dark:bg-red-950/40 dark:border-red-900"
      : healthStatus === labels.pipelineHealth.watch
        ? "text-amber-700 bg-amber-100 border-amber-200 dark:text-amber-300 dark:bg-amber-950/40 dark:border-amber-900"
        : "text-emerald-700 bg-emerald-100 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-900"

  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2 border-border/60 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-base sm:text-lg">{labels.title}</CardTitle>
          <p className="text-xs text-muted-foreground">{labels.subtitle}</p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2.5">
            {priorities.map((item) => {
              const share = (item.value / totalOrders) * 100

              return (
                <div
                  key={item.key}
                  className="rounded-lg border bg-muted/30 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {item.hint}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      {item.value} {labels.meta.orders}
                    </Badge>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      {share.toFixed(0)}% {labels.meta.ofTotal}
                    </span>
                    <Link
                      href={item.href}
                      className="font-medium text-primary hover:underline"
                    >
                      {item.actionLabel}
                    </Link>
                  </div>

                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        item.key === "confirmationBacklog" && "bg-amber-500",
                        item.key === "deliveryFollowup" && "bg-blue-500",
                        item.key === "riskOrders" && "bg-red-500"
                      )}
                      style={{ width: `${Math.min(100, share)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base sm:text-lg">
              {labels.pipelineHealth.title}
            </CardTitle>
            <Badge variant="outline" className={cn("border", healthClass)}>
              {healthStatus}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 gap-2">
            <div className="rounded-lg border bg-emerald-50/70 p-2.5 dark:bg-emerald-950/20">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                {labels.pipelineHealth.successRate}
              </p>
              <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                {stats.successRate.toFixed(0)}%
              </p>
            </div>

            <div className="rounded-lg border bg-blue-50/70 p-2.5 dark:bg-blue-950/20">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                {labels.pipelineHealth.stuckRate}
              </p>
              <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
                {stuckRate.toFixed(0)}%
              </p>
            </div>

            <div className="rounded-lg border bg-red-50/70 p-2.5 dark:bg-red-950/20">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                {labels.pipelineHealth.riskRate}
              </p>
              <p className="text-lg font-bold text-red-700 dark:text-red-300">
                {riskRate.toFixed(0)}%
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
