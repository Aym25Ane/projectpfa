"use client"

import * as React from "react"
import Link from "next/link"
import { endOfDay, format, startOfDay, subDays } from "date-fns"
import {
  CalendarDays,
  ChevronDown,
  Loader2,
  MapPin,
  Package,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useDeliveryDictionary } from "../../_components/delivery-i18n-provider"
import { DeliveryStatusBadge } from "../../_components/delivery-status-badge"
import { formatDeliveryDate } from "../../_lib/delivery-i18n"
import { getDeliveryHistory } from "../../_lib/actions"

interface HistoryClientProps {
  locale: string
}

type DateFilter = "today" | "yesterday" | "week" | "month" | "all"
type StatusFilter = "all" | "delivered" | "issues"

export function HistoryClient({ locale }: HistoryClientProps) {
  const t = useDeliveryDictionary()
  const [deliveries, setDeliveries] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [dateFilter, setDateFilter] = React.useState<DateFilter>("week")
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [expandedDates, setExpandedDates] = React.useState<Set<string>>(
    new Set()
  )

  const loadHistory = React.useCallback(async () => {
    setLoading(true)
    try {
      // Calculate date range based on filter
      let startDate: Date | undefined
      let endDate: Date | undefined
      const now = new Date()

      switch (dateFilter) {
        case "today":
          startDate = startOfDay(now)
          endDate = endOfDay(now)
          break
        case "yesterday":
          startDate = startOfDay(subDays(now, 1))
          endDate = endOfDay(subDays(now, 1))
          break
        case "week":
          startDate = startOfDay(subDays(now, 7))
          break
        case "month":
          startDate = startOfDay(subDays(now, 30))
          break
        case "all":
          // No date filter
          break
      }

      const result = await getDeliveryHistory({
        startDate,
        endDate,
        statusFilter,
        limit: 100,
      })

      if (!result.error && result.deliveries) {
        setDeliveries(result.deliveries)
      }
    } finally {
      setLoading(false)
    }
  }, [dateFilter, statusFilter])

  React.useEffect(() => {
    loadHistory()
  }, [loadHistory])

  // Group deliveries by date
  const groupedByDate = React.useMemo(() => {
    const groups = new Map<string, any[]>()

    deliveries.forEach((delivery) => {
      const dateKey = delivery.deliveredAt
        ? format(new Date(delivery.deliveredAt), "yyyy-MM-dd")
        : delivery.updatedAt
          ? format(new Date(delivery.updatedAt), "yyyy-MM-dd")
          : "unknown"

      if (!groups.has(dateKey)) {
        groups.set(dateKey, [])
      }
      groups.get(dateKey)!.push(delivery)
    })

    // Sort by date descending
    return Array.from(groups.entries()).sort(
      (a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime()
    )
  }, [deliveries])

  const toggleDate = (date: string) => {
    setExpandedDates((prev) => {
      const next = new Set(prev)
      if (next.has(date)) {
        next.delete(date)
      } else {
        next.add(date)
      }
      return next
    })
  }

  // Stats summary
  const stats = React.useMemo(() => {
    const delivered = deliveries.filter((d) => d.status === "DELIVERED").length
    const issues = deliveries.filter((d) =>
      [
        "RETURNED",
        "REFUSED",
        "CANCELLED",
        "NO_ANSWER",
        "UNREACHABLE",
        "PHONE_NUMBER_ERROR",
        "NO_ADDRESS",
      ].includes(d.status)
    ).length

    return { delivered, issues, total: deliveries.length }
  }, [deliveries])

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      <h1 className="text-xl font-bold">{t.history.title}</h1>

      {/* Filters */}
      <div className="flex gap-2">
        <Select
          value={dateFilter}
          onValueChange={(v) => setDateFilter(v as DateFilter)}
        >
          <SelectTrigger className="flex-1 h-9 text-xs">
            <CalendarDays className="mr-1.5 h-3 w-3" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">{t.history.filters.today}</SelectItem>
            <SelectItem value="yesterday">{t.history.filters.yesterday}</SelectItem>
            <SelectItem value="week">{t.history.filters.week}</SelectItem>
            <SelectItem value="month">{t.history.filters.month}</SelectItem>
            <SelectItem value="all">{t.history.filters.all}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <SelectTrigger className="flex-1 h-9 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.history.filters.allStatus}</SelectItem>
            <SelectItem value="delivered">{t.history.filters.delivered}</SelectItem>
            <SelectItem value="issues">{t.history.filters.issues}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-3 gap-2">
        <Card>
          <CardContent className="p-3 text-center">
            <div className="text-xl font-bold">{stats.total}</div>
            <div className="text-[10px] text-muted-foreground">{t.history.stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <div className="text-xl font-bold text-green-600">
              {stats.delivered}
            </div>
            <div className="text-[10px] text-muted-foreground">{t.history.stats.delivered}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <div className="text-xl font-bold text-red-600">{stats.issues}</div>
            <div className="text-[10px] text-muted-foreground">{t.history.stats.issues}</div>
          </CardContent>
        </Card>
      </div>

      {/* Delivery List */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Package className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">{t.history.emptyTitle}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.history.emptyDescription}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {groupedByDate.map(([dateKey, dayDeliveries]) => {
            const dateLabel =
              dateKey === "unknown"
                ? t.common.unknownDate
                : formatDeliveryDate(new Date(dateKey), locale, "EEEE, MMM d")
            const isExpanded = expandedDates.has(dateKey)

            return (
              <Collapsible
                key={dateKey}
                open={isExpanded}
                onOpenChange={() => toggleDate(dateKey)}
              >
                <Card>
                  <CollapsibleTrigger asChild>
                    <CardContent className="flex cursor-pointer items-center justify-between p-3">
                      <div>
                        <div className="font-medium text-sm">{dateLabel}</div>
                        <div className="text-[10px] text-muted-foreground">
                          {t.history.deliveriesCount.replace(
                            "{count}",
                            String(dayDeliveries.length)
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="text-green-600 text-xs"
                        >
                          {
                            dayDeliveries.filter(
                              (d: any) => d.status === "DELIVERED"
                            ).length
                          }{" "}
                          ✓
                        </Badge>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform ${
                            isExpanded ? "rotate-180" : ""
                          }`}
                        />
                      </div>
                    </CardContent>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="border-t">
                      {dayDeliveries.map((delivery: any) => (
                        <Link
                          key={delivery.id}
                          href={`/${locale}/delivery/deliver/${delivery.id}`}
                          className="flex items-center gap-3 border-b p-3 last:border-b-0 hover:bg-muted/30"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-medium truncate">
                                {delivery.order?.orderNumber ??
                                  delivery.deliveryNumber}
                              </span>
                              <DeliveryStatusBadge status={delivery.status} />
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                              <MapPin className="h-2.5 w-2.5 shrink-0" />
                              <span className="truncate">
                                {delivery.recipientCity}
                              </span>
                              {delivery.codAmount && (
                                <>
                                  <span>•</span>
                                  <span className="font-medium">
                                    {delivery.codAmount.toFixed(0)} MAD
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 text-[10px] text-muted-foreground">
                            {delivery.deliveredAt &&
                              formatDeliveryDate(
                                new Date(delivery.deliveredAt),
                                locale,
                                "HH:mm"
                              )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            )
          })}
        </div>
      )}
    </div>
  )
}
