"use client"

import Link from "next/link"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { QuickActionItem } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DynamicIcon } from "@/components/dynamic-icon"

interface QuickActionsProps {
  actions: QuickActionItem[]
  dictionary: SellerDashboardDictionary["quickActions"]
  locale: LocaleType
  isLoading?: boolean
}

const iconMap = {
  Plus: "Plus",
  ShoppingBasket: "ShoppingBag",
  Warehouse: "Warehouse",
  LifeBuoy: "LifeBuoy",
}

const colorMap = {
  blue: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    border: "border-primary/20",
  },
  green: {
    bg: "bg-primary/10 hover:bg-primary/20",
    text: "text-primary",
    border: "border-primary/20",
  },
  orange: {
    bg: "bg-accent/10 hover:bg-accent/20",
    text: "text-accent-foreground",
    border: "border-accent/20",
  },
  purple: {
    bg: "bg-secondary/10 hover:bg-secondary/20",
    text: "text-secondary-foreground",
    border: "border-secondary/20",
  },
}

export function QuickActions({
  actions,
  dictionary,
  locale,
  isLoading = false,
}: QuickActionsProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">{dictionary.title}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-4 bg-muted rounded mb-2"></div>
                <div className="h-3 bg-muted rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">{dictionary.title}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {actions.map((action) => {
          const iconName = iconMap[action.icon as keyof typeof iconMap]
          const colors = colorMap[action.color as keyof typeof colorMap]
          const localizedAction =
            dictionary.items[action.id as keyof typeof dictionary.items]
          const title = localizedAction?.title ?? action.title
          const description = localizedAction?.description ?? action.description
          const href = ensureLocalizedPathname(action.href, locale)

          return (
            <Card
              key={action.id}
              className={`border-2 ${colors.border} hover:shadow-lg transition-all duration-200 group cursor-pointer`}
            >
              <Link href={href}>
                <CardContent className={`p-4 ${colors.bg}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-background rounded-lg shadow-sm group-hover:scale-110 transition-transform border">
                        {iconName && (
                          <DynamicIcon
                            name={iconName as any}
                            className={`h-5 w-5 ${colors.text}`}
                          />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="font-semibold text-foreground text-sm">
                            {title}
                          </h3>
                          {action.count !== undefined && action.count > 0 && (
                            <Badge
                              variant="secondary"
                              className={`${colors.text} bg-background text-xs px-2 py-1 border`}
                            >
                              {action.count}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {description}
                        </p>
                      </div>
                    </div>
                    <DynamicIcon
                      name="ArrowRight"
                      className="h-4 w-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all"
                    />
                  </div>
                </CardContent>
              </Link>
            </Card>
          )
        })}
      </div>

      {/* Additional Mobile-Optimized Actions */}
      <div className="flex flex-col sm:flex-row gap-2">
        <Button
          variant="outline"
          className="flex-1 h-12 text-left justify-start"
          asChild
        >
          <Link
            href={ensureLocalizedPathname("/dashboards/seller/reports", locale)}
          >
            <div className="flex items-center space-x-2">
              <div className="p-1 bg-primary/10 rounded">
                <DynamicIcon
                  name="TrendingUp"
                  className="h-4 w-4 text-primary"
                />
              </div>
              <span className="text-sm">{dictionary.buttons.viewReports}</span>
            </div>
          </Link>
        </Button>

        <Button
          variant="outline"
          className="flex-1 h-12 text-left justify-start"
          asChild
        >
          <Link
            href={ensureLocalizedPathname(
              "/dashboards/seller/settings",
              locale
            )}
          >
            <div className="flex items-center space-x-2">
              <div className="p-1 bg-muted rounded">
                <DynamicIcon
                  name="Settings"
                  className="h-4 w-4 text-muted-foreground"
                />
              </div>
              <span className="text-sm">{dictionary.buttons.settings}</span>
            </div>
          </Link>
        </Button>
      </div>
    </div>
  )
}
