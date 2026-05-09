"use client"

import * as React from "react"
import { toast } from "sonner"
import { MapPin, Package, RefreshCw } from "lucide-react"

import type { LocaleType } from "@/types"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useDeliveryDictionary } from "../../_components/delivery-i18n-provider"
import { PickupCodeChip } from "../../_components/pickup-code-chip"
import { PickupScanDialog } from "../../_components/pickup-scan-dialog"
import { translateDeliveryError } from "../../_lib/delivery-i18n"
import { getAvailableOrders } from "../../_lib/actions"

interface OrdersTabsClientProps {
  locale: string
  initialData: Awaited<ReturnType<typeof getAvailableOrders>>
}

export function OrdersTabsClient({
  locale,
  initialData,
}: OrdersTabsClientProps) {
  const typedLocale = locale as LocaleType
  const t = useDeliveryDictionary()
  const [orders, setOrders] = React.useState<any[]>(initialData.data ?? [])
  const [loading, setLoading] = React.useState(false)
  const [scannerOpen, setScannerOpen] = React.useState(false)

  const loadData = React.useCallback(async () => {
    setLoading(true)
    try {
      const ordersRes = await getAvailableOrders()

      if (ordersRes.error) {
        toast.error(translateDeliveryError(ordersRes.error, t))
        return
      }

      setOrders(ordersRes.data ?? [])
    } finally {
      setLoading(false)
    }
  }, [t])

  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      <PickupScanDialog
        locale={typedLocale}
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        closeOnPickup={false}
        onPickedUp={async (deliveryId) => {
          setOrders((prev) => prev.filter((order) => order.id !== deliveryId))
          await loadData()
        }}
      />
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{t.orders.title}</h1>
          <p className="text-sm text-muted-foreground">
            {t.orders.description}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="default" size="sm" onClick={() => setScannerOpen(true)}>
            {t.scan.title}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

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
            <h3 className="font-semibold text-sm">
              {t.orders.emptyAvailableTitle}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t.orders.emptyAvailableDescription}
            </p>
            <Button onClick={loadData} variant="outline" size="sm" className="mt-3">
              <RefreshCw className="mr-2 h-3 w-3" />
              {t.common.refresh}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {orders.map((order) => {
            const itemCount = order.order?.orderItems?.length ?? 0
            const amount =
              (order.order?.totalPrice ?? 0) + (order.deliveryFeeAmount ?? 0)

            return (
              <div
                key={order.id}
                className="rounded-lg border bg-card p-4 shadow-sm transition-colors hover:bg-muted/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium">
                        #{order.order?.orderNumber}
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {itemCount} {itemCount === 1 ? t.common.item : t.common.items}
                      </Badge>
                      <PickupCodeChip value={order.deliveryNumber} />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-foreground">
                      {order.order?.customer?.name ?? t.common.customer}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{order.recipientAddress}</span>
                    </div>
                  </div>
                  {order.order?.paymentMethod === "CASH_ON_DELIVERY" && (
                    <Badge className="bg-amber-500 text-xs hover:bg-amber-600">
                      {amount.toFixed(0)} MAD
                    </Badge>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2 border-t pt-3">
                  <div className="flex flex-wrap gap-1">
                    {order.order?.orderItems?.slice(0, 2).map((item: any) => (
                      <Badge
                        key={item.id}
                        variant="outline"
                        className="text-[10px]"
                      >
                        {item.productVariantAssignment.product.name}
                      </Badge>
                    ))}
                    {itemCount > 2 && (
                      <Badge variant="outline" className="text-[10px]">
                        +{itemCount - 2}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
