"use client"

import React from "react"
import { rejectStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Loader2, XCircle } from "lucide-react"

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

const rejectSchema = z.object({
  rejectionReason: z.string().min(1, "Please provide a reason for rejection"),
  confirmation: z.boolean().refine((val) => val === true, {
    message: "You must confirm to reject this request",
  }),
})

type RejectFormData = z.infer<typeof rejectSchema>

interface RejectStockRequestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest: StockRequestTableData | null
  showTrigger?: boolean
  onSuccess?: () => void
}

export function RejectStockRequestDialog({
  open,
  onOpenChange,
  stockRequest,
  showTrigger = true,
  onSuccess,
}: RejectStockRequestDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<RejectFormData>({
    resolver: zodResolver(rejectSchema),
    defaultValues: {
      rejectionReason: "",
      confirmation: false,
    },
  })

  function onSubmit(data: RejectFormData) {
    if (!stockRequest) return

    startTransition(async () => {
      try {
        const result = await rejectStockRequest(
          stockRequest.id,
          data.rejectionReason
        )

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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showTrigger && (
        <Button variant="outline" size="sm">
          <XCircle className="mr-2 h-4 w-4" />
          Reject Request
        </Button>
      )}
      <DialogContent className="w-full sm:max-w-2xl md:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Reject Stock Request</DialogTitle>
          <DialogDescription>
            Reject this incoming stock request. Please provide a clear reason
            for the rejection.
          </DialogDescription>
        </DialogHeader>

        {stockRequest && (
          <div className="space-y-4">
            <Alert variant="destructive">
              <AlertDescription>
                <strong>Request #{stockRequest.requestNumber}</strong>
                <br />
                From: {stockRequest.requestingWarehouse?.name}
                <br />
                Items: {stockRequest.items.length} item(s) | Total Requested:{" "}
                {totalRequested}
                <br />
                Priority: {stockRequest.priority}
                <br />
                Status: {stockRequest.status}
              </AlertDescription>
            </Alert>

            {/* Show request items with product details */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Request Items:</Label>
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
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="rejectionReason">Reason for Rejection *</Label>
                <Textarea
                  id="rejectionReason"
                  placeholder="Please explain why this request is being rejected..."
                  {...form.register("rejectionReason")}
                  rows={4}
                />
                {form.formState.errors.rejectionReason && (
                  <p className="text-sm text-red-600">
                    {form.formState.errors.rejectionReason.message}
                  </p>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="confirmation"
                  {...form.register("confirmation")}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <label htmlFor="confirmation" className="text-sm font-medium">
                  I confirm that I want to reject this stock request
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
                  variant="destructive"
                  disabled={isPending || !form.watch("confirmation")}
                >
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Reject Request
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
