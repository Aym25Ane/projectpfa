"use client"

import React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { CheckCircle, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"

import { approveStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import type { StockRequestTableData } from "../_lib/types"

const approveSchema = z.object({
  notes: z.string().optional(),
  confirmation: z.boolean().refine(val => val === true, {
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

  const totalRequested = stockRequest?.items.reduce((sum, item) => sum + item.requestedQuantity, 0) ?? 0
  const totalApproved = stockRequest?.items.reduce((sum, item) => sum + (item.approvedQuantity || 0), 0) ?? 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showTrigger && (
        <Button variant="outline" size="sm">
          <CheckCircle className="mr-2 h-4 w-4" />
          Approve Request
        </Button>
      )}
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Approve Stock Request</DialogTitle>
          <DialogDescription>
            Approve this incoming stock request. This will allow the requesting warehouse to proceed with the transfer.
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
                Items: {stockRequest.items.length} item(s) | Total Requested: {totalRequested}
                {totalApproved > 0 && ` | Total Approved: ${totalApproved}`}
                <br />
                Priority: {stockRequest.priority}
                <br />
                Status: {stockRequest.status}
              </AlertDescription>
            </Alert>

            {/* Show request items */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Request Items:</Label>
              <div className="border rounded-md p-3 bg-muted/50">
                {stockRequest.items.map((item) => (
                  <div key={item.id} className="text-sm py-1">
                    Item #{item.id} - 
                    Requested: {item.requestedQuantity}
                    {item.approvedQuantity !== null && ` | Approved: ${item.approvedQuantity}`}
                  </div>
                ))}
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
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
