"use client"

import * as React from "react"
import { toast } from "sonner"
import { Clock, MapPin, Package, RefreshCw, Send, X } from "lucide-react"

import type { LocaleType } from "@/types"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useDeliveryDictionary } from "../../_components/delivery-i18n-provider"
import {
  formatDeliveryRelativeTime,
  translateDeliveryError,
} from "../../_lib/delivery-i18n"
import {
  cancelDeliveryRequest,
  getAvailableOrders,
  getMyPendingRequests,
  requestDelivery,
} from "../../_lib/actions"

interface OrdersTabsClientProps {
  locale: string
}

type TabType = "available" | "requests"

export function OrdersTabsClient({ locale: _locale }: OrdersTabsClientProps) {
  const locale = _locale as LocaleType
  const t = useDeliveryDictionary()
  const [activeTab, setActiveTab] = React.useState<TabType>("available")
  const [orders, setOrders] = React.useState<any[]>([])
  const [requests, setRequests] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [requesting, setRequesting] = React.useState<number | null>(null)
  const [cancelling, setCancelling] = React.useState<string | null>(null)

  const loadData = React.useCallback(async () => {
    setLoading(true)
    try {
      const [ordersRes, requestsRes] = await Promise.all([
        getAvailableOrders(),
        getMyPendingRequests(),
      ])

      if (ordersRes.error) {
        toast.error(translateDeliveryError(ordersRes.error, t))
      } else {
        setOrders(ordersRes.data ?? [])
      }

      if (requestsRes.error) {
        toast.error(translateDeliveryError(requestsRes.error, t))
      } else {
        setRequests(requestsRes.data ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [t])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleRequestDelivery = async (orderId: number) => {
    setRequesting(orderId)
    try {
      const result = await requestDelivery(orderId)
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        toast.success(t.toasts.requestSent)
        // Reload data to update both tabs
        loadData()
      }
    } finally {
      setRequesting(null)
    }
  }

  const handleCancelRequest = async (requestId: string) => {
    setCancelling(requestId)
    try {
      const result = await cancelDeliveryRequest(requestId)
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        toast.success(t.toasts.requestCancelled)
        setRequests((prev) => prev.filter((r) => r.id !== requestId))
      }
    } finally {
      setCancelling(null)
    }
  }

  // Check if this order has a pending request from current user
  const hasPendingRequest = (order: any) => {
    return order.internalDelivery?.requests?.some(
      (r: any) => r.status === "PENDING"
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{t.orders.title}</h1>
          <p className="text-sm text-muted-foreground">
            {t.orders.description}
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 rounded-lg bg-muted/40 p-1">
        <button
          onClick={() => setActiveTab("available")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-sm font-medium transition-all",
            activeTab === "available"
              ? "bg-background shadow-sm text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Package className="h-4 w-4" />
          {t.orders.availableTab}
          {orders.length > 0 && (
            <Badge variant="secondary" className="h-5 px-1.5 text-xs">
              {orders.length}
            </Badge>
          )}
        </button>
        <button
          onClick={() => setActiveTab("requests")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-md text-sm font-medium transition-all",
            activeTab === "requests"
              ? "bg-background shadow-sm text-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Clock className="h-4 w-4" />
          {t.orders.requestsTab}
          {requests.length > 0 && (
            <Badge variant="secondary" className="h-5 px-1.5 text-xs">
              {requests.length}
            </Badge>
          )}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : activeTab === "available" ? (
        orders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center p-6 text-center">
              <Package className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">
              {t.orders.emptyAvailableTitle}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.orders.emptyAvailableDescription}
            </p>
              <Button
                onClick={loadData}
                variant="outline"
                size="sm"
                className="mt-3"
              >
                <RefreshCw className="mr-2 h-3 w-3" />
                Refresh
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                isPending={hasPendingRequest(order)}
                onRequest={handleRequestDelivery}
                requestingId={requesting}
                locale={locale}
              />
            ))}
          </div>
        )
      ) : requests.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Clock className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">
              {t.orders.emptyRequestsTitle}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.orders.emptyRequestsDescription}
            </p>
            <Button
              onClick={() => setActiveTab("available")}
              variant="outline"
              size="sm"
              className="mt-3"
            >
              <Package className="mr-2 h-3 w-3" />
              {t.orders.viewAvailable}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {requests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              onCancel={handleCancelRequest}
              cancellingId={cancelling}
              locale={locale}
            />
          ))}

          <p className="mt-2 text-center text-xs text-muted-foreground">
            {t.orders.reviewedByManagers}
          </p>
        </div>
      )}
    </div>
  )
}

function OrderCard({
  order,
  isPending,
  onRequest,
  requestingId,
  locale,
}: {
  order: any
  isPending: boolean
  onRequest: (orderId: number) => Promise<void>
  requestingId: number | null
  locale: LocaleType
}) {
  const t = useDeliveryDictionary()
  const itemNames = order.orderItems ?? []
  const customer = order.customer?.name ?? order.customerName ?? t.common.customer
  const amount = (order.totalPrice + (order.deliveryFeeAmount ?? 0)).toFixed(0)

  return (
    <Card className="border bg-card shadow-sm">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground">
              #{order.orderNumber}
            </p>
            <p className="text-sm font-semibold text-foreground">{customer}</p>
          </div>
          <div className="text-right">
            {order.paymentMethod === "CASH_ON_DELIVERY" && (
              <Badge variant="secondary" className="mb-1 text-[11px]">
                {t.orders.codRequired}
              </Badge>
            )}
            <p className="text-lg font-semibold">{amount} {t.common.mad}</p>
          </div>
        </div>
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5" />
          <div>
            <p className="font-medium text-foreground">
              {order.city ?? t.common.destination}
            </p>
            <p className="line-clamp-2">{order.address}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {itemNames.slice(0, 3).map((item: any) => (
            <Badge key={item.id} variant="outline" className="text-[11px]">
              {item.productVariantAssignment?.product?.name ?? t.common.item}
            </Badge>
          ))}
          {itemNames.length > 3 && (
            <Badge variant="outline" className="text-[11px]">
              +{itemNames.length - 3}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs">
          <p className="text-muted-foreground">
            {t.orders.updatedPrefix} {formatRelative(order.updatedAt ?? order.createdAt, locale, t)}
          </p>
          {isPending ? (
            <Badge variant="outline" className="text-[11px]">
              <Clock className="mr-1 h-3 w-3" /> {t.orders.pendingApproval}
            </Badge>
          ) : (
            <Button
              size="sm"
              onClick={() => onRequest(order.id)}
              disabled={requestingId === order.id}
              className="h-8"
            >
              {requestingId === order.id ? (
                <Loader />
              ) : (
                <>
                  <Send className="mr-1.5 h-3 w-3" /> {t.orders.requestRoute}
                </>
              )}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function RequestCard({
  request,
  onCancel,
  cancellingId,
  locale,
}: {
  request: any
  onCancel: (requestId: string) => Promise<void>
  cancellingId: string | null
  locale: LocaleType
}) {
  const t = useDeliveryDictionary()
  const order = request.internalDelivery?.order
  if (!order) return null

  return (
    <Card className="border bg-card shadow-sm">
      <CardContent className="space-y-4 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground">
              #{order.orderNumber}
            </p>
            <p className="text-sm font-semibold text-foreground">
              {order.customer?.name ?? order.customerName ?? t.common.customer}
            </p>
          </div>
          <Badge variant="secondary" className="text-[11px]">
            <Clock className="mr-1 h-3 w-3" /> {t.orders.pendingApproval}
          </Badge>
        </div>
        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <MapPin className="mt-0.5 h-3.5 w-3.5" />
          <div>
            <p className="font-medium text-foreground">
              {order.city ?? t.common.destination}
            </p>
            <p className="line-clamp-2">{order.address}</p>
          </div>
        </div>
        <div className="flex items-center justify-between border-t pt-3 text-xs">
          <p className="text-muted-foreground">
            {t.orders.requestedPrefix} {formatRelative(request.requestedAt, locale, t)}
          </p>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onCancel(request.id)}
            disabled={cancellingId === request.id}
            className="h-8"
          >
            {cancellingId === request.id ? (
              <Loader />
            ) : (
              <>
                <X className="mr-1 h-3 w-3" /> {t.orders.cancelRequest}
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function Loader() {
  return <span className="text-xs text-muted-foreground">...</span>
}

function formatRelative(
  value: string | Date | null | undefined,
  locale: LocaleType,
  dictionary: ReturnType<typeof useDeliveryDictionary>
) {
  return formatDeliveryRelativeTime(value, locale, dictionary)
}
