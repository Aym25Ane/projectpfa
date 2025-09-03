"use client"

import React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { XCircle, Loader2 } from "lucide-react"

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

import { rejectStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
import type { StockRequestTableData } from "../_lib/types"

const rejectSchema = z.object({
  rejectionReason: z.string().min(1, "Please provide a reason for rejection"),
  confirmation: z.boolean().refine(val => val === true, {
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
        const result = await rejectStockRequest(stockRequest.id, data.rejectionReason)
        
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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {showTrigger && (
        <Button variant="outline" size="sm">
          <XCircle className="mr-2 h-4 w-4" />
          Reject Request
        </Button>
      )}
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reject Stock Request</DialogTitle>
          <DialogDescription>
            Reject this incoming stock request. Please provide a clear reason for the rejection.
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
                Items: {stockRequest.items.length} item(s) | Total Requested: {totalRequested}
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
                  </div>
                ))}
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
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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
