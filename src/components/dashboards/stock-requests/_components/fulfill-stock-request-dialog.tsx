"use client"

import React from "react"
import { fulfillStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Loader2, Truck } from "lucide-react"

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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

const fulfillSchema = z.object({
  notes: z.string().optional(),
  confirmation: z.boolean().refine((val) => val === true, {
    message: "You must confirm to start fulfilling this request",
  }),
})

type FulfillFormData = z.infer<typeof fulfillSchema>

interface FulfillStockRequestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest: StockRequestTableData | null
  showTrigger?: boolean
  onSuccess?: () => void
}

export function FulfillStockRequestDialog({
  open,
  onOpenChange,
  stockRequest,
  showTrigger = true,
  onSuccess,
}: FulfillStockRequestDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<FulfillFormData>({
    resolver: zodResolver(fulfillSchema),
    defaultValues: {
      notes: "",
      confirmation: false,
    },
  })

  function onSubmit() {
    if (!stockRequest) return

    startTransition(async () => {
      try {
        const result = await fulfillStockRequest(stockRequest.id)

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

  const totalRequested =
    stockRequest?.items.reduce(
      (sum, item) => sum + item.requestedQuantity,
      0
    ) ?? 0
  const totalApproved =
    stockRequest?.items.reduce(
      (sum, item) => sum + (item.approvedQuantity || 0),
      0
    ) ?? 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showTrigger && (
        <Button variant="outline" size="sm">
          <Truck className="mr-2 h-4 w-4" />
          Start Fulfillment
        </Button>
      )}
      <DialogContent className="w-full sm:max-w-2xl md:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Start Fulfillment</DialogTitle>
          <DialogDescription>
            Begin fulfilling this approved stock request. This will change the
            status to Fulfilling and indicate that the transfer is in progress.
          </DialogDescription>
        </DialogHeader>

        {stockRequest && (
          <div className="space-y-4">
            <Alert>
              <AlertDescription>
                <strong>Request #{stockRequest.requestNumber}</strong>
                <br />
                To: {stockRequest.requestingWarehouse?.name}
                <br />
                Items: {stockRequest.items.length} item(s) | Total Requested:{" "}
                {totalRequested}
                {totalApproved > 0 && ` | Total Approved: ${totalApproved}`}
                <br />
                Priority: {stockRequest.priority}
                <br />
                Status: {stockRequest.status}
              </AlertDescription>
            </Alert>

            {/* Show request items with product details */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Items to Fulfill:</Label>
              <div className="border rounded-md divide-y bg-muted/50 max-h-60 overflow-y-auto">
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
                            Qty: {item.requestedQuantity}
                          </p>
                          {item.approvedQuantity !== null && (
                            <p className="text-xs text-green-600">
                              Approved: {item.approvedQuantity}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <Alert className="bg-blue-50 border-blue-200">
              <AlertDescription className="text-blue-800">
                <strong>Important:</strong> Starting fulfillment indicates that
                you are beginning the physical transfer of stock. Make sure you
                have the approved quantities ready for transfer before
                proceeding.
              </AlertDescription>
            </Alert>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Fulfillment Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about the fulfillment process..."
                  {...form.register("notes")}
                  rows={3}
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="confirmation"
                  {...form.register("confirmation")}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <label htmlFor="confirmation" className="text-sm font-medium">
                  I confirm that I want to start fulfilling this stock request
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
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Start Fulfillment
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
