"use client"

import * as React from "react"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import type { StockRequestTableData } from "@/components/dashboards/stock-requests/_lib/types"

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
import { cancelStockRequest } from "../_lib/actions"

interface CancelStockRequestDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  stockRequest?: StockRequestTableData
  showTrigger?: boolean
  onSuccess?: () => void
}

export function CancelStockRequestDialog({
  open,
  onOpenChange,
  stockRequest,
  onSuccess,
}: CancelStockRequestDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [reason, setReason] = React.useState("")

  const handleCancel = async () => {
    if (!stockRequest) return

    setIsLoading(true)
    try {
      const result = await cancelStockRequest({
        id: stockRequest.id,
        reason: reason.trim() || undefined,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success(result.success)
      onSuccess?.()
      onOpenChange(false)
      setReason("")
    } catch (error) {
      console.error("Error cancelling stock request:", error)
      toast.error("Failed to cancel stock request")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Cancel Stock Request</DialogTitle>
          <DialogDescription>
            Are you sure you want to cancel request{" "}
            {stockRequest?.requestNumber}? This action cannot be undone, but you
            will be able to delete the cancelled request later.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="reason">Cancellation Reason (Optional)</Label>
            <Textarea
              id="reason"
              placeholder="Explain why you're cancelling this request..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            Keep Request
          </Button>
          <Button
            variant="destructive"
            onClick={handleCancel}
            disabled={isLoading}
          >
            {isLoading && (
              <Loader2
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Cancel Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
