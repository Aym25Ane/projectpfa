"use client"

import React from "react"
import { completeStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Check, Loader2 } from "lucide-react"

import type { StockRequestTableData } from "../_lib/types"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const completeSchema = z.object({
  confirmation: z.boolean().refine((val) => val === true, {
    message: "You must confirm to mark this request as complete",
  }),
})

type CompleteFormData = z.infer<typeof completeSchema>

interface CompleteStockRequestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest: StockRequestTableData | null
  showTrigger?: boolean
  onSuccess?: () => void
}

export function CompleteStockRequestDialog({
  open,
  onOpenChange,
  stockRequest,
  showTrigger = true,
  onSuccess,
}: CompleteStockRequestDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<CompleteFormData>({
    resolver: zodResolver(completeSchema),
    defaultValues: {
      confirmation: false,
    },
  })

  function onSubmit() {
    if (!stockRequest) return

    startTransition(async () => {
      try {
        const result = await completeStockRequest(stockRequest.id)

        if (result.success) {
          toast.success(result.message)
          onOpenChange(false)
          onSuccess?.()
          form.reset()
        } else {
          toast.error(result.message)
        }
      } catch (_error) {
        toast.error("Something went wrong. Please try again.")
      }
    })
  }

  function handleOpenChange(open: boolean) {
    if (!open) {
      form.reset()
    }
    onOpenChange(open)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showTrigger && (
        <Button variant="outline" size="sm">
          <Check className="mr-2 h-4 w-4" />
          Mark Complete
        </Button>
      )}
      <DialogContent className="w-full sm:max-w-2xl md:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Complete Stock Request</DialogTitle>
          <DialogDescription>
            Mark this stock request as completed. This indicates that all items
            have been successfully transferred to the requesting warehouse.
          </DialogDescription>
        </DialogHeader>

        {stockRequest && (
          <div className="space-y-4">
            <Alert>
              <AlertDescription>
                <strong>Request #{stockRequest.requestNumber}</strong>
                <br />
                From:{" "}
                {stockRequest.sourceWarehouse?.name ||
                  stockRequest.requester?.firstName +
                    " " +
                    stockRequest.requester?.lastName}
                <br />
                Requesting Warehouse: {stockRequest.requestingWarehouse?.name}
                <br />
                Items: {stockRequest.items.length} item(s)
                <br />
                Priority: {stockRequest.priority}
              </AlertDescription>
            </Alert>

            <div className="rounded-lg border bg-muted/50 max-h-60 overflow-y-auto">
              <h4 className="font-medium p-3 border-b bg-muted/30">
                Items to Complete:
              </h4>
              <div className="divide-y">
                {stockRequest.items.map((item) => {
                  const pva = item.productVariantAssignment
                  const variant = pva?.productVariant
                  const product = pva?.product

                  return (
                    <div key={item.id} className="p-3 text-sm">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">
                            {product?.name || `Item #${item.id}`}
                          </p>
                          {variant && (
                            <p className="text-muted-foreground text-xs mt-0.5">
                              {variant.name} • SKU: {variant.sku}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-medium">
                            Qty:{" "}
                            {item.approvedQuantity || item.requestedQuantity}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="confirmation"
                  {...form.register("confirmation")}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <label htmlFor="confirmation" className="text-sm font-medium">
                  I confirm that all items have been successfully transferred
                  and the request is complete
                </label>
              </div>
              {form.formState.errors.confirmation && (
                <p className="text-sm text-red-600">
                  {form.formState.errors.confirmation.message}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isPending || !form.watch("confirmation")}
                >
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Mark Complete
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
