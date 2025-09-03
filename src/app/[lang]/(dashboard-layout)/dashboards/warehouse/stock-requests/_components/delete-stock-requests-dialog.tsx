"use client"

import * as React from "react"
import { toast } from "sonner"

import type { StockRequestTableData } from "@/components/dashboards/stock-requests/_lib/types"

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
import { Trash2 } from "lucide-react"
import { deleteStockRequests } from "../_lib/actions"

interface DeleteStockRequestsDialogProps {
  stockRequests: StockRequestTableData[]
  showTrigger?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onSuccess?: () => void
}

export function DeleteStockRequestsDialog({
  stockRequests,
  showTrigger = true,
  open,
  onOpenChange,
  onSuccess,
}: DeleteStockRequestsDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const onDelete = React.useCallback(() => {
    startTransition(async () => {
      const { success, error } = await deleteStockRequests({
        ids: stockRequests.map((request) => request.id),
      })

      if (error) {
        toast.error(error)
        return
      }

      onOpenChange?.(false)
      toast.success(success)
      onSuccess?.()
    })
  }, [stockRequests, onOpenChange, onSuccess])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {showTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Trash2 className="mr-2 h-4 w-4" />
            Delete ({stockRequests.length})
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you absolutely sure?</DialogTitle>
          <DialogDescription>
            This action cannot be undone. This will permanently delete{" "}
            <span className="font-medium">{stockRequests.length}</span>
            {stockRequests.length === 1 ? " stock request" : " stock requests"} and all
            associated items.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onDelete}
            disabled={isPending}
          >
            {isPending ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
