"use client"

import * as React from "react"
import { toast } from "sonner"
import { Loader2, Undo2 } from "lucide-react"

import type { POSSaleWithRelations } from "./pos-sales-table-columns"

import { formatPrice } from "@/lib/format"
import { getErrorMessage } from "@/lib/handle-error"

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
import { returnPOSSale } from "../_lib/actions"

interface ReturnSaleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  sale: POSSaleWithRelations | null
}

export function ReturnSaleDialog({
  open,
  onOpenChange,
  sale,
}: ReturnSaleDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  function onReturn() {
    if (!sale) return

    startTransition(async () => {
      const result = await returnPOSSale(sale.id)
      if (result.error) {
        toast.error(getErrorMessage(result.error))
        return
      }
      toast.success("Sale returned successfully. Stock has been restored.")
      onOpenChange(false)
    })
  }

  if (!sale) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Undo2 className="size-5 text-destructive" />
            Return Sale
          </DialogTitle>
          <DialogDescription>
            This will mark the sale as returned and restore all items back to
            warehouse stock.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Sale Number</span>
              <span className="font-medium">{sale.saleNumber}</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Total Amount
              </span>
              <span className="font-medium">
                {formatPrice(Number(sale.totalAmount))}
              </span>
            </div>
            {sale.customer && (
              <div className="mt-2 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Customer</span>
                <span className="font-medium">
                  {sale.customer.name ?? sale.customer.phone}
                </span>
              </div>
            )}
          </div>

          {sale.items && sale.items.length > 0 && (
            <div className="space-y-2">
              <span className="text-sm font-medium">Items to Return</span>
              <ScrollArea className="h-[150px] rounded-md border">
                <div className="p-4 space-y-2">
                  {sale.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between text-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">
                          {item.quantity}x
                        </span>
                        <span>
                          {item.productName}
                          {item.variantName && ` - ${item.variantName}`}
                        </span>
                      </div>
                      <span className="text-muted-foreground">
                        {formatPrice(Number(item.unitPrice) * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          <div className="rounded-lg bg-amber-50 dark:bg-amber-950/20 p-3 text-sm text-amber-800 dark:text-amber-200">
            <p className="font-medium">Warning</p>
            <p className="mt-1 text-xs">
              This action will restore {sale.items?.length ?? 0} item(s) back to
              the warehouse. If the customer paid with a loan, the loan will be
              cancelled. This action cannot be easily undone.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button variant="destructive" onClick={onReturn} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Return Sale
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
