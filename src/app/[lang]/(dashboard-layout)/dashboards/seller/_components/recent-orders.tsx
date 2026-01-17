"use client"

import Link from "next/link"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { OrderWithDetails } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { formatCurrency, formatDateShort } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DynamicIcon } from "@/components/dynamic-icon"

interface RecentOrdersProps {
  orders: OrderWithDetails[]
  dictionary: SellerDashboardDictionary["recentOrders"]
  locale: LocaleType
  isLoading?: boolean
}

const statusColors = {
  NOT_CONFIRMED:
    "bg-yellow-500/10 text-yellow-600 border-yellow-500/20 dark:text-yellow-400",
  CONFIRMED: "bg-primary/10 text-primary border-primary/20",
  CANCELLED: "bg-destructive/10 text-destructive border-destructive/20",
  PROCESSING: "bg-accent/10 text-accent-foreground border-accent/20",
}

export function RecentOrders({
  orders,
  dictionary,
  locale,
  isLoading = false,
}: RecentOrdersProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="flex items-center space-x-3 p-3 border rounded-lg">
                  <div className="h-4 bg-muted rounded flex-1"></div>
                  <div className="h-4 bg-muted rounded w-20"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (orders.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">{dictionary.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <DynamicIcon
              name="Package"
              className="h-12 w-12 text-muted-foreground mx-auto mb-4"
            />
            <p className="text-muted-foreground mb-4">
              {dictionary.emptyState.description}
            </p>
            <Button asChild>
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
          <Button variant="outline" size="sm" asChild>
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/seller/orders",
                locale
              )}
              className="flex items-center space-x-1"
            >
              <span className="text-sm">{dictionary.viewAll}</span>
              <DynamicIcon name="ArrowRight" className="h-3 w-3" />
            </Link>
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="border rounded-lg p-4 hover:shadow-md transition-shadow bg-card"
            >
              {/* Mobile-First Order Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-2 sm:space-y-0">
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
                      <DynamicIcon
                        name="Package"
                        className="h-5 w-5 text-primary"
                      />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">
                      #{order.orderNumber}
                    </p>
                    <div className="flex items-center space-x-2 mt-1">
                      <DynamicIcon
                        name="Calendar"
                        className="h-3 w-3 text-muted-foreground"
                      />
                      <p className="text-xs text-muted-foreground">
                        {formatDateShort(new Date(order.createdAt))}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end sm:space-x-3">
                  <Badge
                    variant="outline"
                    className={`${statusColors[order.status as keyof typeof statusColors]} text-xs px-2 py-1`}
                  >
                    {dictionary.orderStatus[
                      order.status as keyof typeof dictionary.orderStatus
                    ] ?? order.status}
                  </Badge>
                  <p className="text-sm font-bold text-foreground">
                    {formatCurrency(order.totalPrice, locale)}
                  </p>
                </div>
              </div>

              {/* Customer Info - Mobile Optimized */}
              <div className="mt-3 pt-3 border-t">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <DynamicIcon
                      name="Phone"
                      className="h-3 w-3 text-muted-foreground"
                    />
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">{order.customer.name}</span>
                      <span className="ml-2">{order.customer.phone}</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-muted-foreground">
                      {(order.items.length === 1
                        ? dictionary.itemCountSingular
                        : dictionary.itemCountPlural
                      ).replace(
                        "{count}",
                        order.items.length.toLocaleString(locale)
                      )}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      asChild
                    >
                      <Link
                        href={ensureLocalizedPathname(
                          `/dashboards/seller/orders/${order.id}`,
                          locale
                        )}
                      >
                        <DynamicIcon name="ExternalLink" className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>

              {/* Items Preview - Mobile Optimized */}
              {order.items.length > 0 && (
                <div className="mt-2 pt-2 border-t">
                  <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                    <span>{dictionary.itemsLabel}</span>
                    <div className="flex flex-wrap gap-1">
                      {order.items.slice(0, 2).map((item) => (
                        <span
                          key={item.id}
                          className="bg-muted px-2 py-1 rounded"
                        >
                          {item.productVariantAssignment.product.name} (x
                          {item.quantity})
                        </span>
                      ))}
                      {order.items.length > 2 && (
                        <span className="bg-muted px-2 py-1 rounded">
                          {dictionary.moreItems.replace(
                            "{count}",
                            (order.items.length - 2).toLocaleString(locale)
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* View All Orders Button - Mobile Optimized */}
        {orders.length >= 10 && (
          <div className="mt-4 pt-4 border-t">
            <Button variant="outline" className="w-full" asChild>
              <Link
                href={ensureLocalizedPathname(
                  "/dashboards/seller/orders",
                  locale
                )}
              >
                {dictionary.viewAllSuffix.replace(
                  "{count}",
                  orders.length >= 10
                    ? "10+"
                    : orders.length.toLocaleString(locale)
                )}
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
