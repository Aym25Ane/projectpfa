"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { MapPin, Package, RefreshCw } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DeliveryStatusBadge } from "../../_components/delivery-status-badge"
import { getMyDeliveries } from "../../_lib/actions"

interface AssignedDeliveriesClientProps {
  locale: string
}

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

  // Group deliveries by status
  const activeDeliveries = deliveries.filter((d) =>
    ["PICKED_UP", "IN_PROGRESS", "DISTRIBUTION"].includes(d.status)
  )
  const pendingDeliveries = deliveries.filter((d) =>
    ["NEW_PARCEL", "WAITING_PICKUP"].includes(d.status)
  )
  const issueDeliveries = deliveries.filter((d) =>
    [
      "NO_ANSWER",
      "NO_ANSWER_DAY_2",
      "NO_ANSWER_DAY_3",
      "UNREACHABLE",
      "POSTPONED",
      "PHONE_NUMBER_ERROR",
      "NO_ADDRESS",
    ].includes(d.status)
  )

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">My Deliveries</h1>
          <p className="text-sm text-muted-foreground">
            {deliveries.length} active deliveries
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={loadDeliveries}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Package className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="font-semibold">No Active Deliveries</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Request orders from the available list to start delivering.
            </p>
            <Button asChild className="mt-4">
              <Link href={`/${locale}/delivery/available`}>
                View Available Orders
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Active Deliveries */}
          {activeDeliveries.length > 0 && (
            <div>
              <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold text-orange-600 uppercase tracking-wide">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
                In Progress ({activeDeliveries.length})
              </h2>
              <div className="flex flex-col gap-2">
                {activeDeliveries.map((delivery) => (
                  <DeliveryCard
                    key={delivery.id}
                    delivery={delivery}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Pending Pickup */}
          {pendingDeliveries.length > 0 && (
            <div>
              <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold text-blue-600 uppercase tracking-wide">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                Pending Pickup ({pendingDeliveries.length})
              </h2>
              <div className="flex flex-col gap-2">
                {pendingDeliveries.map((delivery) => (
                  <DeliveryCard
                    key={delivery.id}
                    delivery={delivery}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Issues */}
          {issueDeliveries.length > 0 && (
            <div>
              <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold text-red-600 uppercase tracking-wide">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                Issues ({issueDeliveries.length})
              </h2>
              <div className="flex flex-col gap-2">
                {issueDeliveries.map((delivery) => (
                  <DeliveryCard
                    key={delivery.id}
                    delivery={delivery}
                    locale={locale}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function DeliveryCard({ delivery, locale }: { delivery: any; locale: string }) {
  return (
    <Link href={`/${locale}/delivery/deliver/${delivery.id}`} className="block">
      <div className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-medium">
              {delivery.order.orderNumber}
            </span>
            <DeliveryStatusBadge status={delivery.status} />
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{delivery.recipientAddress}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          {delivery.codAmount && !delivery.codCollected && (
            <Badge className="bg-amber-500 hover:bg-amber-600 text-xs">
              {delivery.codAmount.toFixed(0)} MAD
            </Badge>
          )}
          {delivery.attemptCount > 0 && (
            <span className="text-[10px] text-muted-foreground">
              Attempt {delivery.attemptCount}/{delivery.maxAttempts}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
