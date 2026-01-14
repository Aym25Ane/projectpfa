"use client"

import * as React from "react"
import { toast } from "sonner"
import { Clock, MapPin, Package, RefreshCw } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getAvailableOrders, requestDelivery } from "../../_lib/actions"

interface AvailableOrdersClientProps {
  locale: string
}

export function AvailableOrdersClient({
  locale: _locale,
}: AvailableOrdersClientProps) {
  const [orders, setOrders] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [requesting, setRequesting] = React.useState<number | null>(null)

  const loadOrders = React.useCallback(async () => {
    setLoading(true)
    try {
      const result = await getAvailableOrders()
      if (result.error) {
        toast.error(result.error)
      } else {
        setOrders(result.data ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const handleRequestDelivery = async (orderId: number) => {
    setRequesting(orderId)
    try {
      const result = await requestDelivery(orderId)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Request sent! Waiting for approval.")
        // Remove the order from the list after successful request
        setOrders((prev) => prev.filter((o) => o.id !== orderId))
      }
    } finally {
      setRequesting(null)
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
          <h1 className="text-xl font-bold">Available Orders</h1>
          <p className="text-sm text-muted-foreground">
            Orders in your delivery area
          </p>
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={loadOrders}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Package className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">No Available Orders</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              There are no orders available for delivery in your area right now.
            </p>
            <Button
              onClick={loadOrders}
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
                      {(order.totalPrice + order.deliveryFeeAmount).toFixed(0)}{" "}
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
                      {requesting === order.id ? "..." : "Request Delivery"}
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
