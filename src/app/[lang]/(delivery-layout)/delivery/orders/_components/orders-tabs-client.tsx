"use client"

import * as React from "react"
import { toast } from "sonner"
import { Clock, MapPin, Package, RefreshCw, Send, X } from "lucide-react"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
        toast.error(ordersRes.error)
      } else {
        setOrders(ordersRes.data ?? [])
      }

      if (requestsRes.error) {
        toast.error(requestsRes.error)
      } else {
        setRequests(requestsRes.data ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleRequestDelivery = async (orderId: number) => {
    setRequesting(orderId)
    try {
      const result = await requestDelivery(orderId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Request sent! Waiting for approval.")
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
        toast.error(result.error)
      } else {
        toast.success("Request cancelled")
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
          <h1 className="text-xl font-bold">Orders</h1>
          <p className="text-sm text-muted-foreground">
            Find and track delivery orders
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
      <div className="flex gap-2 p-1 bg-muted/50 rounded-lg">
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
          Available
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
          My Requests
          {requests.length > 0 && (
            <Badge className="h-5 px-1.5 text-xs bg-amber-500 hover:bg-amber-500">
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
        // Available Orders Tab
        orders.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center p-6 text-center">
              <Package className="mb-3 h-10 w-10 text-muted-foreground" />
              <h3 className="font-semibold text-sm">No Available Orders</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                There are no orders available for delivery in your area right
                now.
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
            {orders.map((order) => {
              const isPending = hasPendingRequest(order)

              return (
                <div
                  key={order.id}
                  className="rounded-lg border p-3 transition-colors hover:bg-muted/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-medium">
                          {order.orderNumber}
                        </span>
                        <Badge variant="secondary" className="text-xs">
                          {order.orderItems.length} item(s)
                        </Badge>
                        {isPending && (
                          <Badge
                            variant="outline"
                            className="text-xs text-amber-600 border-amber-300"
                          >
                            <Clock className="mr-1 h-3 w-3" />
                            Pending
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{order.address}</span>
                      </div>
                    </div>
                    {order.paymentMethod === "CASH_ON_DELIVERY" && (
                      <Badge className="bg-amber-500 hover:bg-amber-600 text-xs shrink-0">
                        {(order.totalPrice + order.deliveryFeeAmount).toFixed(
                          0
                        )}{" "}
                        MAD
                      </Badge>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t">
                    <div className="flex flex-wrap gap-1">
                      {order.orderItems.slice(0, 2).map((item: any) => (
                        <Badge
                          key={item.id}
                          variant="outline"
                          className="text-[10px]"
                        >
                          {item.productVariantAssignment.product.name}
                        </Badge>
                      ))}
                      {order.orderItems.length > 2 && (
                        <Badge variant="outline" className="text-[10px]">
                          +{order.orderItems.length - 2}
                        </Badge>
                      )}
                    </div>
                    {isPending ? (
                      <span className="text-xs text-muted-foreground">
                        Awaiting approval...
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleRequestDelivery(order.id)}
                        disabled={requesting === order.id}
                        className="h-7 text-xs"
                      >
                        {requesting === order.id ? (
                          "..."
                        ) : (
                          <>
                            <Send className="mr-1 h-3 w-3" />
                            Request
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )
      ) : // My Requests Tab
      requests.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Clock className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">No Pending Requests</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              You haven&apos;t requested any deliveries yet.
            </p>
            <Button
              onClick={() => setActiveTab("available")}
              variant="outline"
              size="sm"
              className="mt-3"
            >
              <Package className="mr-2 h-3 w-3" />
              View Available
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {requests.map((request) => {
            const order = request.internalDelivery?.order
            if (!order) return null

            return (
              <div
                key={request.id}
                className="rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-900/10 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-medium">
                        {order.orderNumber}
                      </span>
                      <Badge
                        variant="outline"
                        className="text-xs text-amber-600 border-amber-400 bg-amber-100 dark:bg-amber-900/30"
                      >
                        <Clock className="mr-1 h-3 w-3" />
                        Pending Approval
                      </Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{order.address}</span>
                    </div>
                  </div>
                  {order.paymentMethod === "CASH_ON_DELIVERY" && (
                    <Badge className="bg-amber-500 hover:bg-amber-600 text-xs shrink-0">
                      {(order.totalPrice + order.deliveryFeeAmount).toFixed(0)}{" "}
                      MAD
                    </Badge>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-amber-200 dark:border-amber-900/50">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>
                      Requested{" "}
                      {new Date(request.requestedAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCancelRequest(request.id)}
                    disabled={cancelling === request.id}
                    className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    {cancelling === request.id ? (
                      "..."
                    ) : (
                      <>
                        <X className="mr-1 h-3 w-3" />
                        Cancel
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )
          })}

          <p className="text-center text-xs text-muted-foreground mt-2">
            Requests are reviewed by warehouse managers. You&apos;ll be notified
            when approved.
          </p>
        </div>
      )}
    </div>
  )
}
