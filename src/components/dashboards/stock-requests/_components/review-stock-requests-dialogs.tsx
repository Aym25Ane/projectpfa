"use client"

import * as React from "react"
import { toast } from "sonner"
import { Check, Package, X } from "lucide-react"

import type { StockRequestTableData } from "../_lib/types"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { fulfillStockRequests, reviewStockRequests } from "../_lib/actions"

interface ReviewStockRequestsDialogProps {
  stockRequests: StockRequestTableData[]
  variant: "approve" | "reject"
  showTrigger?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
}

export function ReviewStockRequestsDialog({
  stockRequests,
  variant,
  showTrigger = true,
  open,
  onOpenChange,
  onSuccess,
}: ReviewStockRequestsDialogProps) {
  const [isPending, startTransition] = React.useTransition()
  const [adminNotes, setAdminNotes] = React.useState("")

  const onReview = React.useCallback(() => {
    startTransition(async () => {
      const { success, error } = await reviewStockRequests({
        ids: stockRequests.map((request) => request.id),
        status: variant === "approve" ? "APPROVED" : "REJECTED",
        adminNotes: adminNotes.trim() || undefined,
      })

      if (error) {
        toast.error(error)
        return
      }

      onOpenChange?.(false)
      setAdminNotes("")
      toast.success(success)
      onSuccess?.()
    })
  }, [stockRequests, variant, adminNotes, onOpenChange, onSuccess])

  const icon = variant === "approve" ? Check : X
  const title = variant === "approve" ? "Approve" : "Reject"
  const action = variant === "approve" ? "approve" : "reject"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {showTrigger && (
        <DialogTrigger asChild>
          <Button
            variant={variant === "approve" ? "default" : "destructive"}
            size="sm"
          >
            {React.createElement(icon, { className: "mr-2 h-4 w-4" })}
            {title} ({stockRequests.length})
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title} Stock Requests</DialogTitle>
          <DialogDescription>
            Are you sure you want to {action}{" "}
            <span className="font-medium">{stockRequests.length}</span>
            {stockRequests.length === 1 ? " stock request" : " stock requests"}?
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="adminNotes">Admin Notes (Optional)</Label>
            <Textarea
              id="adminNotes"
              placeholder={`Add a note about why you ${action}ed this request...`}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            variant={variant === "approve" ? "default" : "destructive"}
            onClick={onReview}
            disabled={isPending}
          >
            {isPending ? `${title.slice(0, -1)}ing...` : title}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface FulfillStockRequestsDialogProps {
  stockRequests: StockRequestTableData[]
  showTrigger?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
}

export function FulfillStockRequestsDialog({
  stockRequests,
  showTrigger = true,
  open,
  onOpenChange,
  onSuccess,
}: FulfillStockRequestsDialogProps) {
  const [isPending, startTransition] = React.useTransition()
  const [adminNotes, setAdminNotes] = React.useState("")

  const onFulfill = React.useCallback(() => {
    startTransition(async () => {
      const { success, error } = await fulfillStockRequests({
        ids: stockRequests.map((request) => request.id),
        adminNotes: adminNotes.trim() || undefined,
      })

      if (error) {
        toast.error(error)
        return
      }

      onOpenChange?.(false)
      setAdminNotes("")
      toast.success(success)
      onSuccess?.()
    })
  }, [stockRequests, adminNotes, onOpenChange, onSuccess])

  const approvedRequests = stockRequests.filter(
    (req) => req.status === "APPROVED"
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {showTrigger && (
        <DialogTrigger asChild>
          <Button variant="default" size="sm">
            <Package className="mr-2 h-4 w-4" />
            Mark as Fulfilled ({approvedRequests.length})
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark Requests as Fulfilled</DialogTitle>
          <DialogDescription>
            Are you sure you want to mark{" "}
            <span className="font-medium">{approvedRequests.length}</span>
            {approvedRequests.length === 1 ? " request" : " requests"} as
            fulfilled?
            {stockRequests.length !== approvedRequests.length && (
              <span className="text-amber-600">
                {" "}
                Only approved requests will be fulfilled.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="adminNotes">Fulfillment Notes (Optional)</Label>
            <Textarea
              id="adminNotes"
              placeholder="Add notes about the fulfillment process..."
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            onClick={onFulfill}
            disabled={isPending || approvedRequests.length === 0}
          >
            {isPending ? "Fulfilling..." : "Mark as Fulfilled"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
