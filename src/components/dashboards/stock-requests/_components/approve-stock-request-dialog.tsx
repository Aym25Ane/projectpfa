"use client"

import React from "react"
import { approveStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { CheckCircle, Loader2 } from "lucide-react"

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

const approveSchema = z.object({
  notes: z.string().optional(),
  confirmation: z.boolean().refine((val) => val === true, {
    message: "You must confirm to approve this request",
  }),
})

type ApproveFormData = z.infer<typeof approveSchema>

interface ApproveStockRequestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest: StockRequestTableData | null
  showTrigger?: boolean
  onSuccess?: () => void
}

export function ApproveStockRequestDialog({
  open,
  onOpenChange,
  stockRequest,
  showTrigger = true,
  onSuccess,
}: ApproveStockRequestDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<ApproveFormData>({
    resolver: zodResolver(approveSchema),
    defaultValues: {
      notes: "",
      confirmation: false,
    },
  })

  function onSubmit() {
    if (!stockRequest) return

    startTransition(async () => {
      try {
        const result = await approveStockRequest(stockRequest.id)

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
          <CheckCircle className="mr-2 h-4 w-4" />
          Approve Request
        </Button>
      )}
      <DialogContent className="w-full sm:max-w-2xl md:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Approve Stock Request</DialogTitle>
          <DialogDescription>
            Approve this incoming stock request. This will allow the requesting
            warehouse to proceed with the transfer.
          </DialogDescription>
        </DialogHeader>

        {stockRequest && (
          <div className="space-y-4">
            <Alert>
              <AlertDescription>
                <strong>Request #{stockRequest.requestNumber}</strong>
                <br />
                From: {stockRequest.requestingWarehouse?.name}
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

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Approval Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes about this approval..."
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
                  I confirm that I want to approve this stock request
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
                  className="bg-green-600 hover:bg-green-700"
                >
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Approve Request
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
