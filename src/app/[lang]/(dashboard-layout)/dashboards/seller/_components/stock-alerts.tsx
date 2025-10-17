"use client"

import Link from "next/link"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { StockAlert } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DynamicIcon } from "@/components/dynamic-icon"

interface StockAlertsProps {
  alerts: StockAlert[]
  dictionary: SellerDashboardDictionary["stockAlerts"]
  locale: LocaleType
  isLoading?: boolean
}

const alertConfig = {
  OUT_OF_STOCK: {
    color: "bg-destructive/10 text-destructive border-destructive/20",
    icon: "AlertTriangle",
    iconColor: "text-destructive",
  },
  CRITICAL: {
    color:
      "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:text-orange-400",
    icon: "AlertCircle",
    iconColor: "text-orange-600 dark:text-orange-400",
  },
  LOW: {
    color:
      "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:text-yellow-400",
    icon: "Alert",
    iconColor: "text-yellow-600 dark:text-yellow-400",
  },
}

export function StockAlerts({
  alerts,
  dictionary,
  locale,
  isLoading = false,
}: StockAlertsProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="flex items-center space-x-3 p-3 border rounded-lg">
                  <div className="h-4 bg-muted rounded flex-1"></div>
                  <div className="h-4 bg-muted rounded w-16"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <DynamicIcon
              name="Check"
              className="h-12 w-12 text-primary mx-auto mb-4"
            />
            <p className="text-muted-foreground mb-4">
              {dictionary.emptyState.description}
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link
                href={ensureLocalizedPathname(
                  "/dashboards/seller/inventory",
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
          <Badge variant="destructive" className="text-xs">
            {(alerts.length === 1
              ? dictionary.alertsBadge.singular
              : dictionary.alertsBadge.plural
            ).replace("{count}", alerts.length.toString())}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {alerts.slice(0, 5).map((alert) => {
            const config = alertConfig[alert.alertLevel]

            return (
              <div
                key={`${alert.productId}-${alert.variantInfo}`}
                className="flex items-center justify-between p-3 border rounded-lg hover:shadow-sm transition-shadow bg-card"
              >
                <div className="flex items-center space-x-3 flex-1 min-w-0">
                  <div
                    className={`p-2 rounded-lg bg-background border ${config.color.split(" ")[2]}`}
                  >
                    <DynamicIcon
                      name={config.icon as any}
                      className={`h-4 w-4 ${config.iconColor}`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {alert.productName}
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <p className="text-xs text-muted-foreground truncate">
                        {alert.variantInfo}
                      </p>
                      <div className="text-xs text-muted-foreground ml-2">
                        <span className="font-medium">
                          {alert.currentStock}
                        </span>
                        <span className="text-muted-foreground/60">
                          /{alert.minimumStock} {dictionary.minLabel}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Badge
                    variant="outline"
                    className={`${config.color} text-xs px-2 py-1`}
                  >
                    {dictionary.alertLevels[alert.alertLevel] ??
                      alert.alertLevel}
                  </Badge>
                </div>
              </div>
            )
          })}
        </div>

        {/* Mobile-optimized action buttons */}
        <div className="flex flex-col sm:flex-row gap-2 mt-4 pt-4 border-t">
          <Button variant="outline" className="flex-1 h-10 text-sm" asChild>
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/seller/inventory",
                locale
              )}
            >
              <DynamicIcon name="Package" className="h-4 w-4 mr-2" />
              {dictionary.viewInventory}
            </Link>
          </Button>

          {alerts.some((alert) => alert.alertLevel === "OUT_OF_STOCK") && (
            <Button className="flex-1 h-10 text-sm" asChild>
              <Link
                href={ensureLocalizedPathname(
                  "/dashboards/seller/restock",
                  locale
                )}
              >
                <DynamicIcon name="Plus" className="h-4 w-4 mr-2" />
                {dictionary.requestRestock}
              </Link>
            </Button>
          )}
        </div>

        {/* Show more alerts if there are many */}
        {alerts.length > 5 && (
          <div className="mt-3 pt-3 border-t">
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs"
              asChild
            >
              <Link
                href={ensureLocalizedPathname(
                  "/dashboards/seller/inventory?filter=low-stock",
                  locale
                )}
              >
                {dictionary.viewAll.replace(
                  "{count}",
                  alerts.length.toString()
                )}
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
