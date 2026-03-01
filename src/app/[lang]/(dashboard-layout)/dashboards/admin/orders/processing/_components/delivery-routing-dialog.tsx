"use client"

import * as React from "react"
import { sendOrdersToDelivery } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { sendToInternalDelivery } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions"
import { toast } from "sonner"
import {
  AlertTriangle,
  Building2,
  Check,
  Loader2,
  Package,
  Truck,
  Users,
} from "lucide-react"

import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface DeliveryRoutingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orders: OrderWithRelations[]
  onComplete: () => void
}

type DeliveryType = "INTERNAL" | "EXTERNAL"

interface CategorizedOrder {
  order: OrderWithRelations
  suggestedType: DeliveryType
  selectedType: DeliveryType
  reason: string
}

function categorizeOrders(orders: OrderWithRelations[]): CategorizedOrder[] {
  return orders.map((order) => {
    // Force INTERNAL if the warehouse's delivery integration is marked internal
    const isInternalCompany =
      order.fulfillmentWarehouse?.deliveryCompany?.isInternal === true

    // Otherwise, fall back to the local-city check (junction table)
    const isLocal =
      isInternalCompany ||
      (order.deliveryFee?.warehouses?.some(
        (w) => w.warehouseId === order.fulfillmentWarehouseId
      ) ??
        false)

    const suggestedType: DeliveryType = isLocal ? "INTERNAL" : "EXTERNAL"
    const reason = isInternalCompany
      ? `Internal delivery integration (${order.fulfillmentWarehouse?.deliveryCompany ? "internal" : ""})`
      : isLocal
        ? `Same city delivery (${order.deliveryFee?.city})`
        : `Inter-city delivery to ${order.deliveryFee?.city || "unknown"}`

    return {
      order,
      suggestedType,
      selectedType: suggestedType,
      reason,
    }
  })
}

export function DeliveryRoutingDialog({
  open,
  onOpenChange,
  orders,
  onComplete,
}: DeliveryRoutingDialogProps) {
  const [isPending, startTransition] = React.useTransition()
  const [categorizedOrders, setCategorizedOrders] = React.useState<
    CategorizedOrder[]
  >([])
  const [activeTab, setActiveTab] = React.useState<"review" | "processing">(
    "review"
  )
  const [processingStatus, setProcessingStatus] = React.useState<{
    internal: { processed: number; errors: string[] } | null
    external: { processed: number; errors: string[] } | null
  }>({ internal: null, external: null })

  // Categorize orders when dialog opens
  React.useEffect(() => {
    if (open && orders.length > 0) {
      setCategorizedOrders(categorizeOrders(orders))
      setActiveTab("review")
      setProcessingStatus({ internal: null, external: null })
    }
  }, [open, orders])

  const internalOrders = categorizedOrders.filter(
    (c) => c.selectedType === "INTERNAL"
  )
  const externalOrders = categorizedOrders.filter(
    (c) => c.selectedType === "EXTERNAL"
  )

  const toggleOrderType = (orderId: number) => {
    setCategorizedOrders((prev) =>
      prev.map((c) =>
        c.order.id === orderId
          ? {
              ...c,
              selectedType:
                c.selectedType === "INTERNAL" ? "EXTERNAL" : "INTERNAL",
            }
          : c
      )
    )
  }

  const handleProcess = () => {
    startTransition(async () => {
      setActiveTab("processing")

      const results = {
        internal: null as { processed: number; errors: string[] } | null,
        external: null as { processed: number; errors: string[] } | null,
      }

      // Process internal deliveries
      if (internalOrders.length > 0) {
        const internalIds = internalOrders.map((c) => c.order.id)
        const result = await sendToInternalDelivery({ orderIds: internalIds })

        if (result.success && result.data) {
          results.internal = {
            processed: result.data.created,
            errors: result.data.errors,
          }
        } else {
          results.internal = {
            processed: 0,
            errors: [result.error || "Failed to process internal deliveries"],
          }
        }
      }

      // Process external deliveries
      if (externalOrders.length > 0) {
        const externalIds = externalOrders.map((c) => c.order.id)
        const result = await sendOrdersToDelivery({ orderIds: externalIds })

        if (result.success && result.data) {
          results.external = {
            processed: result.data.created,
            errors: result.data.errors,
          }
        } else {
          results.external = {
            processed: 0,
            errors: [result.error || "Failed to process external deliveries"],
          }
        }
      }

      setProcessingStatus(results)

      // Show summary toast
      const totalProcessed =
        (results.internal?.processed || 0) + (results.external?.processed || 0)
      const totalErrors =
        (results.internal?.errors.length || 0) +
        (results.external?.errors.length || 0)

      if (totalProcessed > 0) {
        toast.success(`${totalProcessed} order(s) sent to delivery`)
      }
      if (totalErrors > 0) {
        toast.warning(`${totalErrors} order(s) had issues`)
      }
    })
  }

  const handleClose = () => {
    onOpenChange(false)
    if (
      processingStatus.internal?.processed ||
      processingStatus.external?.processed
    ) {
      onComplete()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5" />
            Send to Delivery - Routing Decision
          </DialogTitle>
          <DialogDescription>
            Review how orders will be routed based on delivery destination.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "review" | "processing")}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="review" disabled={isPending}>
              Review ({categorizedOrders.length})
            </TabsTrigger>
            <TabsTrigger value="processing" disabled={activeTab === "review"}>
              Processing
            </TabsTrigger>
          </TabsList>

          <TabsContent value="review" className="mt-4 space-y-4">
            {/* Internal Deliveries */}
            <div className="rounded-lg border">
              <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
                <Users className="h-4 w-4 text-green-600" />
                <span className="font-medium">
                  Internal Delivery ({internalOrders.length})
                </span>
                <Badge variant="secondary" className="ml-auto">
                  Our Personnel
                </Badge>
              </div>
              {internalOrders.length > 0 ? (
                <ScrollArea className="max-h-40">
                  <div className="divide-y">
                    {internalOrders.map(({ order }) => (
                      <div
                        key={order.id}
                        className="flex items-center justify-between px-4 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium">
                            #{order.orderNumber}
                          </span>
                          <span className="mx-2 text-muted-foreground">→</span>
                          <span>{order.deliveryFee?.city}</span>
                        </div>
                        {/* Only allow switching to external if company is NOT internal-only */}
                        {!order.fulfillmentWarehouse?.deliveryCompany
                          ?.isInternal && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleOrderType(order.id)}
                          >
                            Switch to External
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <p className="px-4 py-3 text-sm text-muted-foreground">
                  No orders for internal delivery
                </p>
              )}
            </div>

            {/* External Deliveries */}
            <div className="rounded-lg border">
              <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
                <Building2 className="h-4 w-4 text-blue-600" />
                <span className="font-medium">
                  External Delivery ({externalOrders.length})
                </span>
                <Badge variant="secondary" className="ml-auto">
                  Delivery Company
                </Badge>
              </div>
              {externalOrders.length > 0 ? (
                <ScrollArea className="max-h-40">
                  <div className="divide-y">
                    {externalOrders.map(({ order }) => (
                      <div
                        key={order.id}
                        className="flex items-center justify-between px-4 py-2 text-sm"
                      >
                        <div>
                          <span className="font-medium">
                            #{order.orderNumber}
                          </span>
                          <span className="mx-2 text-muted-foreground">→</span>
                          <span>{order.deliveryFee?.city}</span>
                        </div>
                        {order.deliveryFee?.warehouses?.some(
                          (w) => w.warehouseId === order.fulfillmentWarehouseId
                        ) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleOrderType(order.id)}
                          >
                            Switch to Internal
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <p className="px-4 py-3 text-sm text-muted-foreground">
                  No orders for external delivery
                </p>
              )}
            </div>

            {/* Info box */}
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm dark:border-blue-900 dark:bg-blue-950">
              <p className="text-blue-800 dark:text-blue-200">
                <strong>Note:</strong> Internal deliveries are handled by your
                warehouse personnel. External deliveries are sent to the
                assigned delivery company API. Orders from warehouses with an
                internal integration are always routed internally.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="processing" className="mt-4 space-y-4">
            {/* Internal Results */}
            {internalOrders.length > 0 && (
              <div className="rounded-lg border">
                <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
                  <Users className="h-4 w-4 text-green-600" />
                  <span className="font-medium">Internal Delivery</span>
                </div>
                <div className="p-4">
                  {processingStatus.internal ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        {processingStatus.internal.processed > 0 ? (
                          <Check className="h-4 w-4 text-green-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-yellow-600" />
                        )}
                        <span>
                          {processingStatus.internal.processed} order(s)
                          processed
                        </span>
                      </div>
                      {processingStatus.internal.errors.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {processingStatus.internal.errors.map((err, i) => (
                            <p key={i} className="text-sm text-destructive">
                              {err}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing {internalOrders.length} order(s)...
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* External Results */}
            {externalOrders.length > 0 && (
              <div className="rounded-lg border">
                <div className="flex items-center gap-2 border-b bg-muted/50 px-4 py-3">
                  <Building2 className="h-4 w-4 text-blue-600" />
                  <span className="font-medium">External Delivery (Ozone)</span>
                </div>
                <div className="p-4">
                  {processingStatus.external ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        {processingStatus.external.processed > 0 ? (
                          <Check className="h-4 w-4 text-green-600" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-yellow-600" />
                        )}
                        <span>
                          {processingStatus.external.processed} order(s)
                          processed
                        </span>
                      </div>
                      {processingStatus.external.errors.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {processingStatus.external.errors.map((err, i) => (
                            <p key={i} className="text-sm text-destructive">
                              {err}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing {externalOrders.length} order(s)...
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          {activeTab === "review" ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleProcess}
                disabled={isPending || categorizedOrders.length === 0}
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Package className="mr-2 h-4 w-4" />
                    Process All ({categorizedOrders.length})
                  </>
                )}
              </Button>
            </>
          ) : (
            <Button onClick={handleClose}>
              {isPending ? "Processing..." : "Done"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
