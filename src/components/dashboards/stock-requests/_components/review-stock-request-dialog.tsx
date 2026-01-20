"use client"

import React from "react"
import { reviewStockRequest } from "@/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions"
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

const reviewSchema = z.object({
  confirmation: z.boolean().refine((val) => val === true, {
    message: "You must confirm to start reviewing this request",
  }),
})

type ReviewFormData = z.infer<typeof reviewSchema>

interface ReviewStockRequestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest: StockRequestTableData | null
  showTrigger?: boolean
  onSuccess?: () => void
}

export function ReviewStockRequestDialog({
  open,
  onOpenChange,
  stockRequest,
  showTrigger = true,
  onSuccess,
}: ReviewStockRequestDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<ReviewFormData>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      confirmation: false,
    },
  })

  function onSubmit() {
    if (!stockRequest) return

    startTransition(async () => {
      try {
        const result = await reviewStockRequest(stockRequest.id)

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
          Review Request
        </Button>
      )}
      <DialogContent className="w-full sm:max-w-2xl md:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review Stock Request</DialogTitle>
          <DialogDescription>
            Start reviewing this incoming stock request. This will change the
            status to Reviewing and allow you to approve or reject the request.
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

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="confirmation"
                  {...form.register("confirmation")}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <label htmlFor="confirmation" className="text-sm font-medium">
                  I confirm that I want to start reviewing this stock request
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
                  Start Review
                </Button>
              </DialogFooter>
            </form>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
