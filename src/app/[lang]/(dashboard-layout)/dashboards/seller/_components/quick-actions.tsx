"use client"

import Link from "next/link"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { QuickActionItem } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
    border: "border-primary/20 hover:border-primary/40",
  },
  green: {
    bg: "bg-emerald-500/10 hover:bg-emerald-500/20",
    text: "text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/20 hover:border-emerald-500/40",
  },
  orange: {
    bg: "bg-amber-500/10 hover:bg-amber-500/20",
    text: "text-amber-700 dark:text-amber-300",
    border: "border-amber-500/20 hover:border-amber-500/40",
  },
  red: {
    bg: "bg-red-500/10 hover:bg-red-500/20",
    text: "text-red-700 dark:text-red-300",
    border: "border-red-500/20 hover:border-red-500/40",
  },
  purple: {
    bg: "bg-violet-500/10 hover:bg-violet-500/20",
    text: "text-violet-700 dark:text-violet-300",
    border: "border-violet-500/20 hover:border-violet-500/40",
  },
} as const

const fallbackColors = {
  bg: "bg-muted/50 hover:bg-muted",
  text: "text-primary",
  border: "border-border",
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
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{dictionary.title}</CardTitle>
          <Badge variant="outline" className="text-xs">
            {actions.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {actions.map((action, index) => {
            const iconName = iconMap[action.icon as keyof typeof iconMap]
            const colors =
              colorMap[action.color as keyof typeof colorMap] ?? fallbackColors
            const localizedAction =
              dictionary.items[action.id as keyof typeof dictionary.items]
            const title = localizedAction?.title ?? action.title
            const description =
              localizedAction?.description ?? action.description
            const href = ensureLocalizedPathname(action.href, locale)
            const isPrimary = index === 0

            return (
              <Link
                key={action.id}
                href={href}
                className={`group rounded-lg border px-3 py-2.5 transition-colors ${colors.border} ${colors.bg}`}
                title={description}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border bg-background/80">
                      {iconName ? (
                        <DynamicIcon
                          name={iconName as any}
                          className={`h-4 w-4 shrink-0 ${colors.text}`}
                        />
                      ) : null}
                    </span>
                    <span className="truncate text-sm font-medium text-foreground">
                      {title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {action.count !== undefined && action.count > 0 ? (
                      <Badge
                        variant="secondary"
                        className="px-1.5 py-0 text-[10px]"
                      >
                        {action.count}
                      </Badge>
                    ) : null}
                    {isPrimary ? (
                      <DynamicIcon
                        name="Sparkles"
                        className="h-3.5 w-3.5 text-amber-500"
                      />
                    ) : null}
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
