"use client"

import { AlertCircle, AlertTriangle, Package, TrendingDown } from "lucide-react"

import type { AlertsSummary } from "../types"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface AlertsSummaryCardsProps {
  summary: AlertsSummary
}

export function AlertsSummaryCards({ summary }: AlertsSummaryCardsProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "DH",
    }).format(amount)
  }

  const cards = [
    {
      title: "Out of Stock",
      value: summary.outOfStockCount,
      description: "Items with zero quantity",
      icon: AlertTriangle,
      color: "text-red-600",
      bgColor: "bg-red-100",
      trend: summary.outOfStockCount > 0 ? "critical" : "good",
    },
    {
      title: "Low Stock",
      value: summary.lowStockCount,
      description: "Items with 1-5 units left",
      icon: TrendingDown,
      color: "text-yellow-600",
      bgColor: "bg-yellow-100",
      trend: summary.lowStockCount > 10 ? "warning" : "normal",
    },
    {
      title: "Critical Alerts",
      value: summary.criticalAlerts,
      description: "Urgent attention needed",
      icon: AlertCircle,
      color: "text-orange-600",
      bgColor: "bg-orange-100",
      trend: summary.criticalAlerts > 0 ? "critical" : "good",
    },
    {
      title: "Total Value at Risk",
      value: formatCurrency(summary.totalValue),
      description: `Across ${summary.totalProducts} products`,
      icon: Package,
      color: "text-blue-600",
      bgColor: "bg-blue-100",
      trend: "neutral",
    },
  ]

  const getTrendBadge = (trend: string) => {
    switch (trend) {
      case "critical":
        return (
          <Badge variant="destructive" className="text-xs">
            Critical
          </Badge>
        )
      case "warning":
        return (
          <Badge
            variant="secondary"
            className="text-xs bg-yellow-100 text-yellow-800"
          >
            Warning
          </Badge>
        )
      case "good":
        return (
          <Badge
            variant="secondary"
            className="text-xs bg-green-100 text-green-800"
          >
            Good
          </Badge>
        )
      default:
        return null
    }
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {cards.map((card, index) => {
        const Icon = card.icon
        return (
          <Card key={index} className="relative overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-3 sm:p-6">
              <CardTitle className="text-xs sm:text-sm font-medium truncate">
                {card.title}
              </CardTitle>
              <div
                className={`p-1.5 sm:p-2 rounded-full ${card.bgColor} flex-shrink-0`}
              >
                <Icon className={`h-3 w-3 sm:h-4 sm:w-4 ${card.color}`} />
              </div>
            </CardHeader>
            <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1 min-w-0">
                  <div className="text-lg sm:text-2xl font-bold truncate">
                    {typeof card.value === "string"
                      ? card.value
                      : card.value.toLocaleString()}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {card.description}
                  </p>
                </div>
                <div className="mt-2 sm:mt-0 sm:ml-2">
                  {getTrendBadge(card.trend)}
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
