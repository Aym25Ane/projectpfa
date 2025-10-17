"use client"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { SellerStats } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { DynamicIcon } from "@/components/dynamic-icon"

interface OverviewStatsProps {
  stats: SellerStats
  dictionary: SellerDashboardDictionary["overviewStats"]
  locale: LocaleType
  isLoading?: boolean
}

export function OverviewStats({
  stats,
  dictionary,
  locale,
  isLoading = false,
}: OverviewStatsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {[...Array(8)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="h-4 bg-muted rounded mb-2"></div>
              <div className="h-6 bg-muted rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  const statsCards = [
    {
      key: "totalSales" as const,
      value: stats.totalSales.toLocaleString(locale),
      icon: "TrendingUp",
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      key: "revenue" as const,
      value: formatCurrency(stats.totalRevenue, locale),
      icon: "DollarSign",
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      key: "totalOrders" as const,
      value: stats.totalOrders.toLocaleString(locale),
      icon: "ShoppingBag",
      color: "text-muted-foreground",
      bgColor: "bg-muted",
    },
    {
      key: "commissions" as const,
      value: formatCurrency(stats.totalCommissions, locale),
      icon: "Wallet",
      color: "text-muted-foreground",
      bgColor: "bg-muted",
    },
    {
      key: "pending" as const,
      value: stats.pendingOrders.toLocaleString(locale),
      icon: "Clock",
      color:
        stats.pendingOrders > 0 ? "text-destructive" : "text-muted-foreground",
      bgColor: stats.pendingOrders > 0 ? "bg-destructive/10" : "bg-muted",
    },
    {
      key: "completed" as const,
      value: stats.completedOrders.toLocaleString(locale),
      icon: "Check",
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      key: "todaysSales" as const,
      value: formatCurrency(stats.todaySales, locale),
      icon: "Calendar",
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      key: "thisMonth" as const,
      value: formatCurrency(stats.thisMonthSales, locale),
      icon: "TrendingUp",
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        {stats.pendingOrders > 0 && (
          <Badge
            variant="secondary"
            className="bg-yellow-500/10 text-yellow-600 dark:text-yellow-400"
          >
            {dictionary.pendingBadge.replace(
              "{count}",
              stats.pendingOrders.toLocaleString(locale)
            )}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {statsCards.map((card) => (
          <Card
            key={card.key}
            className="hover:shadow-md transition-shadow cursor-pointer group"
          >
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div
                  className={`p-2 rounded-lg ${card.bgColor} group-hover:scale-110 transition-transform`}
                >
                  <DynamicIcon
                    name={card.icon as any}
                    className={`h-4 w-4 ${card.color}`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-muted-foreground truncate">
                    {dictionary.cards[card.key]?.title ?? card.key}
                  </p>
                  <p className="text-xl font-bold text-foreground truncate">
                    {card.value}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {dictionary.cards[card.key]?.description ?? ""}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Weekly Performance Summary - Mobile Optimized */}
      <Card className="border-l-4 border-l-primary">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                {dictionary.weeklySummary.title}
              </p>
              <p className="text-2xl font-bold text-foreground">
                {formatCurrency(stats.thisWeekSales, locale)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">
                {dictionary.weeklySummary.comparison}
              </p>
              <p className="text-sm font-semibold text-primary">
                {dictionary.weeklySummary.growthIndicator}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
