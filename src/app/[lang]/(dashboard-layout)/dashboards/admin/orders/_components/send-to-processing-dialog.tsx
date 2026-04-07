"use client"

import * as React from "react"
import { ArrowRight, Loader2 } from "lucide-react"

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

interface OrderSummary {
  id: number
  orderNumber: string
  customerName: string | null
  itemsCount: number
}

interface SendToProcessingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orders: OrderSummary[]
  onConfirm: () => void
  isPending: boolean
  dictionary?: Record<string, any>
}

export function SendToProcessingDialog({
  open,
  onOpenChange,
  orders,
  onConfirm,
  isPending,
  dictionary,
}: SendToProcessingDialogProps) {
  if (orders.length === 0) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRight className="size-5 text-blue-600" />
            {dictionary?.title ?? "Send to Processing"}
          </DialogTitle>
          <DialogDescription>
            {dictionary?.descriptionPrefix ?? "Are you sure you want to send"}{" "}
            <span className="font-semibold text-foreground">
              {orders.length}{" "}
              {orders.length > 1
                ? (dictionary?.orders ?? "orders")
                : (dictionary?.order ?? "order")}
            </span>{" "}
            {dictionary?.descriptionSuffix ??
              "to processing? This action will change their status from Confirmed to Processing."}
          </DialogDescription>
        </DialogHeader>

        {orders.length > 0 && (
          <div className="space-y-2">
            <span className="text-sm font-medium">
              {dictionary?.ordersToProcess ?? "Orders to process:"}
            </span>
            <ScrollArea className="max-h-[200px] rounded-md border">
              <div className="p-3 space-y-2">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-primary">
                        {order.orderNumber}
                      </span>
                      <span className="text-muted-foreground">
                        -{" "}
                        {order.customerName ||
                          (dictionary?.unknown ?? "Unknown")}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-xs">
                      {dictionary?.itemCount?.replace(
                        "{count}",
                        String(order.itemsCount)
                      ) ??
                        `${order.itemsCount} item${order.itemsCount > 1 ? "s" : ""}`}
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {dictionary?.cancel ?? "Cancel"}
          </Button>
          <Button onClick={onConfirm} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {dictionary?.confirm ?? "Confirm"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
