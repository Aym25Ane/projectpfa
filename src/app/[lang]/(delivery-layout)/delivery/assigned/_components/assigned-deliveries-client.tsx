"use client"

import * as React from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"
import {
  AlertTriangle,
  ChevronRight,
  Clock3,
  MapPin,
  Package2,
  RefreshCw,
  UserRound,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type { InternalDeliveryStatus } from "@prisma/client"

import {
  DELIVERY_STATUS_CONFIG,
  DELIVERY_STATUS_GROUPS,
} from "@/constants/delivery-status"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DeliveryStatusBadge } from "../../_components/delivery-status-badge"
import { getMyDeliveries } from "../../_lib/actions"

interface AssignedDeliveriesClientProps {
  locale: LocaleType
}

type DeliverySectionKey = "live" | "awaiting" | "issues"

interface DeliverySection {
  key: DeliverySectionKey
  title: string
  description: string
  accentClass: string
  statuses: Set<InternalDeliveryStatus>
}

const LIVE_STATUSES: InternalDeliveryStatus[] = [
  "PICKED_UP",
  ...DELIVERY_STATUS_GROUPS.IN_TRANSIT,
  ...DELIVERY_STATUS_GROUPS.ACTIVE_DELIVERY,
]
const AWAITING_STATUSES: InternalDeliveryStatus[] = [
  "NEW_PARCEL",
  "WAITING_PICKUP",
  "PRE_PICKED_UP",
]
const ISSUE_STATUSES: InternalDeliveryStatus[] = [
  ...DELIVERY_STATUS_GROUPS.COMMUNICATION_ISSUES,
  ...DELIVERY_STATUS_GROUPS.TEAM_FOLLOW_UP,
  ...DELIVERY_STATUS_GROUPS.DELIVERY_ATTEMPTS,
]

const STATUS_SETS = {
  live: new Set<InternalDeliveryStatus>(LIVE_STATUSES),
  awaiting: new Set<InternalDeliveryStatus>(AWAITING_STATUSES),
  issues: new Set<InternalDeliveryStatus>(ISSUE_STATUSES),
}

const DELIVERY_SECTIONS: DeliverySection[] = [
  {
    key: "live",
    title: "Live routes",
    description: "Currently on the road",
    accentClass: "border-border bg-card text-foreground",
    statuses: STATUS_SETS.live,
  },
  {
    key: "awaiting",
    title: "Awaiting pickup",
    description: "Parcels to collect soon",
    accentClass: "border-border bg-card text-foreground",
    statuses: STATUS_SETS.awaiting,
  },
  {
    key: "issues",
    title: "Needs attention",
    description: "Follow up with the customer",
    accentClass: "border-border bg-card text-foreground",
    statuses: STATUS_SETS.issues,
  },
]

export function AssignedDeliveriesClient({
  locale,
}: AssignedDeliveriesClientProps) {
  const [deliveries, setDeliveries] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)

  const loadDeliveries = React.useCallback(async () => {
    setLoading(true)
    try {
      const result = await getMyDeliveries()
      if (result.error) {
        toast.error(result.error)
      } else {
        setDeliveries(result.data ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadDeliveries()
  }, [loadDeliveries])

  const groupedDeliveries = React.useMemo(() => {
    return deliveries.reduce(
      (acc, delivery) => {
        const status = delivery.status as InternalDeliveryStatus
        const matchedSection =
          DELIVERY_SECTIONS.find((section) => section.statuses.has(status)) ??
          DELIVERY_SECTIONS[0]

        acc[matchedSection.key].push(delivery)
        return acc
      },
      {
        live: [],
        awaiting: [],
        issues: [],
      } as Record<DeliverySectionKey, any[]>
    )
  }, [deliveries])

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 pb-28 sm:gap-6 sm:pb-32">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Delivery board
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            My Deliveries
          </h1>
          <p className="text-sm text-muted-foreground">
            {deliveries.length} parcels assigned today
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={loadDeliveries}
          disabled={loading}
          aria-label="Refresh"
        >
          <RefreshCw
            className={cn("h-4 w-4", loading && "animate-spin")}
          ></RefreshCw>
        </Button>
      </div>

      {loading ? (
        <LoadingPlaceholder />
      ) : deliveries.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Package2 className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="font-semibold">No active routes</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Pick a parcel from the available list to start your shift.
            </p>
            <Button asChild className="mt-4">
              <Link href={`/${locale}/delivery/available`}>
                Browse available orders
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {DELIVERY_SECTIONS.map((section) => {
            const items = groupedDeliveries[section.key]
            if (!items.length) {
              return null
            }

            return (
              <section key={section.key} className="space-y-3">
                <div
                  className={cn(
                    "rounded-2xl border px-4 py-3 shadow-sm",
                    section.accentClass
                  )}
                >
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-semibold uppercase tracking-widest">
                      {section.title}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {section.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {items.map((delivery: any) => (
                    <DeliveryCard
                      key={delivery.id}
                      delivery={delivery}
                      locale={locale}
                      isIssue={section.key === "issues"}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

function DeliveryCard({
  delivery,
  locale,
  isIssue,
}: {
  delivery: any
  locale: LocaleType
  isIssue?: boolean
}) {
  const status = delivery.status as InternalDeliveryStatus
  const statusConfig = DELIVERY_STATUS_CONFIG[status]
  const orderNumber = delivery.order?.orderNumber ?? delivery.deliveryNumber
  const customer =
    delivery.order?.customer?.name || delivery.recipientName || "Customer"
  const codDue = delivery.codAmount && !delivery.codCollected
  const itemCount = delivery.order?.orderItems?.length ?? 0
  const lastUpdate = getRelativeTime(
    delivery.updatedAt || delivery.assignedAt || delivery.createdAt
  )

  return (
    <Link href={`/${locale}/delivery/deliver/${delivery.id}`} className="block">
      <article className="rounded-2xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/50">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {orderNumber}
              </span>
              <DeliveryStatusBadge status={status} locale={locale} />
            </div>
            <p className="text-sm font-semibold leading-tight">{customer}</p>
            <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="line-clamp-2">
                {delivery.recipientAddress}, {delivery.recipientCity}
              </span>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <UserRound className="h-3.5 w-3.5" />
            <span>{delivery.order?.customer?.phone ?? "—"}</span>
          </div>
          <span className="text-muted-foreground">•</span>
          <div className="flex items-center gap-1">
            <Clock3 className="h-3.5 w-3.5" />
            <span>{lastUpdate ?? "Just now"}</span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {codDue && (
            <Badge variant="secondary" className="text-[11px] font-semibold">
              COD {Math.round(delivery.codAmount)} MAD
            </Badge>
          )}
          {itemCount > 0 && (
            <Badge variant="outline" className="text-[11px]">
              {itemCount} items
            </Badge>
          )}
          {delivery.attemptCount > 0 && (
            <Badge variant="outline" className="text-[11px]">
              Attempt {delivery.attemptCount}/{delivery.maxAttempts}
            </Badge>
          )}
          {isIssue && (
            <Badge variant="secondary" className="text-[11px]">
              Follow up
            </Badge>
          )}
        </div>

        {statusConfig?.name && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-xs">
            {isIssue ? (
              <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
            ) : (
              <Package2 className="h-3.5 w-3.5 text-primary" />
            )}
            <div className="flex-1">
              <p className="font-semibold text-foreground">
                {statusConfig.name}
              </p>
              <p className="text-muted-foreground">{statusConfig.nameFr}</p>
            </div>
          </div>
        )}
      </article>
    </Link>
  )
}

function LoadingPlaceholder() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="h-28 rounded-2xl border bg-muted/40 animate-pulse"
        />
      ))}
    </div>
  )
}

function getRelativeTime(value?: string | Date | null) {
  if (!value) {
    return null
  }

  try {
    return formatDistanceToNow(new Date(value), { addSuffix: true })
  } catch (_error) {
    return null
  }
}
