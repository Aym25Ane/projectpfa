"use client"

import * as React from "react"
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Package,
  RotateCcw,
  Truck,
  User,
  Warehouse,
} from "lucide-react"

import type { ScannedOrderData } from "../_lib/queries"
import type { ReturnItemState } from "./return-item-row"

import { cn } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { STATUS_DISPLAY } from "../../../_lib/status-categories"
import { processRestock } from "../_lib/actions"
import { DAMAGE_REASON_LABELS } from "../_lib/schemas"
import { ReturnItemRow } from "./return-item-row"

interface ScannedOrderDisplayProps {
  order: ScannedOrderData
  onBack: () => void
  onProcessed: () => void
}

export function ScannedOrderDisplay({
  order,
  onBack,
  onProcessed,
}: ScannedOrderDisplayProps) {
  // Initialize item states
  const [itemStates, setItemStates] = React.useState<
    Record<number, ReturnItemState>
  >(() => {
    const states: Record<number, ReturnItemState> = {}
    for (const item of order.items) {
      states[item.orderItemId] = {
        orderItemId: item.orderItemId,
        productVariantAssignmentId: item.productVariantAssignmentId,
        quantity: item.quantity,
        condition: "GOOD",
        restockedQuantity: item.quantity,
        damagedQuantity: 0,
        damageReason: null,
        damageNotes: "",
      }
    }
    return states
  })

  const [isProcessing, setIsProcessing] = React.useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)

  const handleItemChange = (state: ReturnItemState) => {
    setItemStates((prev) => ({
      ...prev,
      [state.orderItemId]: state,
    }))
  }

  // Calculate summary
  const summary = React.useMemo(() => {
    const items = Object.values(itemStates)
    const goodItems = items.filter((i) => i.condition === "GOOD").length
    const damagedItems = items.filter((i) => i.condition === "DAMAGED").length
    const splitItems = items.filter((i) => i.condition === "SPLIT").length

    const totalRestocked = items.reduce(
      (sum, i) => sum + i.restockedQuantity,
      0
    )
    const totalDamaged = items.reduce((sum, i) => sum + i.damagedQuantity, 0)

    const hasMissingDamageReasons = items.some(
      (i) => i.damagedQuantity > 0 && !i.damageReason
    )

    return {
      goodItems,
      damagedItems,
      splitItems,
      totalRestocked,
      totalDamaged,
      totalItems: order.items.length,
      isValid: !hasMissingDamageReasons,
    }
  }, [itemStates, order.items.length])

  const handleProcess = async () => {
    setIsProcessing(true)

    try {
      const items = Object.values(itemStates).map((state) => ({
        orderItemId: state.orderItemId,
        productVariantAssignmentId: state.productVariantAssignmentId,
        quantity: state.quantity,
        condition: (state.damagedQuantity === state.quantity
          ? "DAMAGED"
          : "GOOD") as "GOOD" | "DAMAGED",
        restockedQuantity: state.restockedQuantity,
        damagedQuantity: state.damagedQuantity,
        damageReason: state.damageReason,
        damageNotes: state.damageNotes || null,
      }))

      const result = await processRestock({
        deliveryId: order.deliveryId,
        deliveryType: order.deliveryType,
        orderId: order.orderId,
        items,
      })

      if (result.success && result.data) {
        toast({
          title: "Return Processed",
          description: `${result.data.totalQuantityRestocked} item(s) restocked, ${result.data.totalQuantityDamaged} item(s) marked as damaged`,
        })
        onProcessed()
      } else {
        toast({
          title: "Error",
          description: result.error || "Failed to process return",
          variant: "destructive",
        })
      }
    } catch (_error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsProcessing(false)
      setShowConfirmDialog(false)
    }
  }

  const markAllAsGood = () => {
    const newStates: Record<number, ReturnItemState> = {}
    for (const item of order.items) {
      newStates[item.orderItemId] = {
        orderItemId: item.orderItemId,
        productVariantAssignmentId: item.productVariantAssignmentId,
        quantity: item.quantity,
        condition: "GOOD",
        restockedQuantity: item.quantity,
        damagedQuantity: 0,
        damageReason: null,
        damageNotes: "",
      }
    }
    setItemStates(newStates)
  }

  const statusDisplay = STATUS_DISPLAY[order.status]

  return (
    <div className="space-y-6">
      {/* Order Header */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={onBack}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div>
                <CardTitle className="text-xl">
                  Order #{order.orderNumber}
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Process returned items for restocking
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "text-sm",
                statusDisplay?.color === "red" && "border-red-500 text-red-600",
                statusDisplay?.color === "amber" &&
                  "border-amber-500 text-amber-600"
              )}
            >
              {statusDisplay?.label || order.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground">Customer</p>
                <p className="font-medium">{order.customerName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Warehouse className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground">Warehouse</p>
                <p className="font-medium">{order.warehouseName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground">Delivery Type</p>
                <p className="font-medium">
                  {order.deliveryType === "EXTERNAL" ? "External" : "Internal"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-muted-foreground">Items</p>
                <p className="font-medium">{order.items.length} item(s)</p>
              </div>
            </div>
          </div>

          {order.returnReason && (
            <div className="mt-4 rounded-lg bg-amber-50 dark:bg-amber-950/20 p-3 text-sm">
              <p className="text-amber-800 dark:text-amber-200">
                <strong>Return Reason:</strong> {order.returnReason}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Items Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Return Items</h3>
          <Button variant="outline" size="sm" onClick={markAllAsGood}>
            <RotateCcw className="mr-2 h-4 w-4" />
            Mark All as Good
          </Button>
        </div>

        <div className="space-y-3">
          {order.items.map((item) => (
            <ReturnItemRow
              key={item.orderItemId}
              item={item}
              state={itemStates[item.orderItemId]!}
              onChange={handleItemChange}
            />
          ))}
        </div>
      </div>

      {/* Summary & Actions */}
      <Card className="sticky bottom-4 shadow-lg">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Summary */}
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-green-500" />
                <span className="text-sm">
                  <strong>{summary.totalRestocked}</strong> to restock
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-red-500" />
                <span className="text-sm">
                  <strong>{summary.totalDamaged}</strong> damaged
                </span>
              </div>
              {summary.splitItems > 0 && (
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-amber-500" />
                  <span className="text-sm">
                    <strong>{summary.splitItems}</strong> split
                  </span>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onBack}>
                Cancel
              </Button>
              <Button
                onClick={() => setShowConfirmDialog(true)}
                disabled={!summary.isValid || isProcessing}
                className="min-w-[140px]"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Process Return
                  </>
                )}
              </Button>
            </div>
          </div>

          {!summary.isValid && (
            <p className="text-sm text-red-600 mt-2 flex items-center gap-1">
              <AlertTriangle className="h-4 w-4" />
              Please select a damage reason for all damaged items
            </p>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Return Processing</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4">
                <p>
                  You are about to process the return for order{" "}
                  <strong>#{order.orderNumber}</strong>.
                </p>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Items to restock:</span>
                    <span className="font-medium text-green-600">
                      {summary.totalRestocked}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Damaged items:</span>
                    <span className="font-medium text-red-600">
                      {summary.totalDamaged}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Destination warehouse:</span>
                    <span className="font-medium">{order.warehouseName}</span>
                  </div>
                </div>

                {summary.totalDamaged > 0 && (
                  <>
                    <Separator />
                    <div className="rounded-lg bg-red-50 dark:bg-red-950/20 p-3">
                      <p className="text-sm font-medium text-red-800 dark:text-red-200 mb-2">
                        Damaged Items:
                      </p>
                      <ul className="text-sm text-red-700 dark:text-red-300 space-y-1">
                        {Object.values(itemStates)
                          .filter((s) => s.damagedQuantity > 0)
                          .map((s) => {
                            const item = order.items.find(
                              (i) => i.orderItemId === s.orderItemId
                            )
                            return (
                              <li key={s.orderItemId}>
                                {item?.productName}: {s.damagedQuantity}x -{" "}
                                {s.damageReason
                                  ? DAMAGE_REASON_LABELS[s.damageReason]
                                  : "No reason"}
                              </li>
                            )
                          })}
                      </ul>
                    </div>
                  </>
                )}

                <p className="text-sm text-muted-foreground">
                  This action cannot be undone.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isProcessing}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleProcess}
              disabled={isProcessing}
              className="bg-primary"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                "Confirm & Process"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
