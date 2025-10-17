"use client"

import Link from "next/link"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { PerformanceData } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { formatCurrency, formatNumberToCompact } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DynamicIcon } from "@/components/dynamic-icon"

interface PerformanceChartProps {
  data: PerformanceData[]
  dictionary: SellerDashboardDictionary["performance"]
  locale: LocaleType
  isLoading?: boolean
}

// Simple mobile-first chart using CSS bars
function SimpleChart({
  data,
  locale,
  dictionary,
}: {
  data: PerformanceData[]
  locale: LocaleType
  dictionary: SellerDashboardDictionary["performance"]
}) {
  if (data.length === 0) return null

  const maxRevenue = Math.max(...data.map((d) => d.revenue))
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  })

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{dictionary.chart.subtitle}</span>
        <div className="flex items-center gap-6">
          <span>{dictionary.chart.revenueLabel}</span>
          <span>{dictionary.chart.ordersLabel}</span>
        </div>
      </div>

      <div className="space-y-2">
        {data.slice(-7).map((item) => (
          <div key={item.period} className="flex items-center space-x-3">
            <div className="text-xs text-muted-foreground w-12 text-right">
              {dateFormatter.format(new Date(item.date))}
            </div>
            <div className="flex-1 bg-muted rounded-full h-6 relative overflow-hidden">
              <div
                className="bg-gradient-to-r from-primary to-primary/80 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                style={{
                  width:
                    maxRevenue > 0
                      ? `${(item.revenue / maxRevenue) * 100}%`
                      : "0%",
                  minWidth: item.revenue > 0 ? "20px" : "0px",
                }}
              >
                {item.revenue > 0 && (
                  <span className="text-xs text-primary-foreground font-medium">
                    {formatNumberToCompact(item.revenue, locale)}
                  </span>
                )}
              </div>
            </div>
            <div className="w-16 text-right">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                {dictionary.chart.ordersLabel}
              </p>
              <p className="text-xs text-muted-foreground">
                {`${item.orders.toLocaleString(locale)} ${
                  item.orders === 1
                    ? dictionary.chart.orderSingular
                    : dictionary.chart.orderPlural
                }`}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PerformanceChart({
  data,
  dictionary,
  locale,
  isLoading = false,
}: PerformanceChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center space-x-3">
                  <div className="w-12 h-4 bg-muted rounded"></div>
                  <div className="flex-1 h-6 bg-muted rounded"></div>
                  <div className="w-16 h-4 bg-muted rounded"></div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0)
  const totalOrders = data.reduce((sum, item) => sum + item.orders, 0)
  const totalSales = data.reduce((sum, item) => sum + item.sales, 0)
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0

  const recentData = data.slice(-7)
  const previousPeriodData = data.slice(-14, -7)
  const recentRevenue = recentData.reduce((sum, item) => sum + item.revenue, 0)
  const previousRevenue = previousPeriodData.reduce(
    (sum, item) => sum + item.revenue,
    0
  )

  const growthRate =
    previousRevenue > 0
      ? ((recentRevenue - previousRevenue) / previousRevenue) * 100
      : 0
  const growthRateFormatter = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <DynamicIcon
              name="TrendingUp"
              className="h-12 w-12 text-muted-foreground mx-auto mb-4"
            />
            <p className="text-muted-foreground mb-4">
              {dictionary.emptyState.description}
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link
                href={ensureLocalizedPathname(
                  "/dashboards/seller/orders/new",
                  locale
                )}
              >
                {dictionary.emptyState.cta}
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
          <Badge
            variant="outline"
            className={`${growthRate >= 0 ? "text-primary border-primary/20" : "text-destructive border-destructive/20"}`}
          >
            <DynamicIcon
              name={growthRate >= 0 ? "TrendingUp" : "TrendingDown"}
              className="h-3 w-3 mr-1"
            />
            {growthRateFormatter.format(Math.abs(growthRate))}%
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {/* Key Metrics - Mobile Optimized */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="text-center p-3 bg-primary/10 rounded-lg">
            <p className="text-xs text-primary font-medium">
              {dictionary.metrics.totalRevenue}
            </p>
            <p className="text-lg font-bold text-foreground">
              {formatCurrency(totalRevenue, locale)}
            </p>
          </div>
          <div className="text-center p-3 bg-primary/10 rounded-lg">
            <p className="text-xs text-primary font-medium">
              {dictionary.metrics.totalOrders}
            </p>
            <p className="text-lg font-bold text-foreground">
              {formatNumberToCompact(totalOrders, locale)}
            </p>
          </div>
        </div>

        {/* Chart */}
        <SimpleChart data={data} locale={locale} dictionary={dictionary} />

        {/* Additional Metrics */}
        <div className="mt-6 pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center space-x-3 p-3 bg-muted rounded-lg">
            <DynamicIcon
              name="Target"
              className="h-5 w-5 text-accent-foreground"
            />
            <div>
              <p className="text-xs text-muted-foreground">
                {dictionary.metrics.avgOrderValue}
              </p>
              <p className="text-sm font-semibold text-foreground">
                {formatCurrency(averageOrderValue, locale)}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3 p-3 bg-muted rounded-lg">
            <DynamicIcon
              name="ShoppingBag"
              className="h-5 w-5 text-accent-foreground"
            />
            <div>
              <p className="text-xs text-muted-foreground">
                {dictionary.metrics.totalSales}
              </p>
              <p className="text-sm font-semibold text-foreground">
                {formatNumberToCompact(totalSales, locale)}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2 mt-4">
          <Button variant="outline" className="flex-1 h-10 text-sm" asChild>
            <Link href={ensureLocalizedPathname("/dashboards/seller", locale)}>
              <DynamicIcon name="Activity" className="h-4 w-4 mr-2" />
              {dictionary.actions.dashboardOverview}
            </Link>
          </Button>

          <Button variant="outline" className="flex-1 h-10 text-sm" asChild>
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/seller/reports",
                locale
              )}
            >
              <DynamicIcon name="File" className="h-4 w-4 mr-2" />
              {dictionary.actions.exportReport}
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
