"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { DynamicIcon } from "@/components/dynamic-icon"
import { formatCurrency } from "@/lib/utils"
import type { SellerStats } from "../types"

interface OverviewStatsProps {
  stats: SellerStats
  isLoading?: boolean
}

export function OverviewStats({ stats, isLoading = false }: OverviewStatsProps) {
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
      title: "Total Sales",
      value: stats.totalSales.toLocaleString(),
      icon: "TrendingUp",
      color: "text-primary",
      bgColor: "bg-primary/10",
      description: "Confirmed orders"
    },
    {
      title: "Revenue",
      value: formatCurrency(stats.totalRevenue),
      icon: "DollarSign",
      color: "text-primary",
      bgColor: "bg-primary/10",
      description: "Total earnings"
    },
    {
      title: "Total Orders",
      value: stats.totalOrders.toLocaleString(),
      icon: "ShoppingBag",
      color: "text-muted-foreground",
      bgColor: "bg-muted",
      description: "All orders"
    },
    {
      title: "Commissions",
      value: formatCurrency(stats.totalCommissions),
      icon: "Wallet",
      color: "text-muted-foreground",
      bgColor: "bg-muted",
      description: "Earned commissions"
    },
    {
      title: "Pending",
      value: stats.pendingOrders.toLocaleString(),
      icon: "Clock",
      color: stats.pendingOrders > 0 ? "text-destructive" : "text-muted-foreground",
      bgColor: stats.pendingOrders > 0 ? "bg-destructive/10" : "bg-muted",
      description: "Awaiting confirmation"
    },
    {
      title: "Completed",
      value: stats.completedOrders.toLocaleString(),
      icon: "Check",
      color: "text-primary",
      bgColor: "bg-primary/10",
      description: "Successfully processed"
    },
    {
      title: "Today's Sales",
      value: formatCurrency(stats.todaySales),
      icon: "Calendar",
      color: "text-primary",
      bgColor: "bg-primary/10",
      description: "Sales today"
    },
    {
      title: "This Month",
      value: formatCurrency(stats.thisMonthSales),
      icon: "TrendingUp",
      color: "text-primary",
      bgColor: "bg-primary/10",
      description: "Monthly sales"
    }
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Overview</h2>
        {stats.pendingOrders > 0 && (
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 dark:text-yellow-400">
            {stats.pendingOrders} pending
          </Badge>
        )}
      </div>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {statsCards.map((card) => (
          <Card 
            key={card.title} 
            className="hover:shadow-md transition-shadow cursor-pointer group"
          >
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className={`p-2 rounded-lg ${card.bgColor} group-hover:scale-110 transition-transform`}>
                  <DynamicIcon name={card.icon as any} className={`h-4 w-4 ${card.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-muted-foreground truncate">
                    {card.title}
                  </p>
                  <p className="text-xl font-bold text-foreground truncate">
                    {card.value}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {card.description}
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
              <p className="text-sm font-medium text-muted-foreground">This Week</p>
              <p className="text-2xl font-bold text-foreground">
                {formatCurrency(stats.thisWeekSales)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">vs last week</p>
              <p className="text-sm font-semibold text-primary">
                +12% ↗
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
