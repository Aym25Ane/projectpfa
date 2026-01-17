"use client"

import * as React from "react"
import { toast } from "sonner"
import { Trash2 } from "lucide-react"

import type { OrderWithRelations } from "./orders-table-columns"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { deleteOrders } from "../_lib/actions"

interface DeleteOrdersDialogProps
  extends React.ComponentPropsWithoutRef<typeof Dialog> {
  orders: OrderWithRelations[]
  showTrigger?: boolean
  onSuccess?: () => void
}

export function DeleteOrdersDialog({
  orders,
  showTrigger = true,
  onSuccess,
  ...props
}: DeleteOrdersDialogProps) {
  const [isDeletePending, startDeleteTransition] = React.useTransition()

  // Check if any orders are confirmed
  const hasConfirmedOrders = React.useMemo(() => {
    return orders.some((order) => order.status === "CONFIRMED")
  }, [orders])

  // Get confirmed order numbers for display
  const confirmedOrderNumbers = React.useMemo(() => {
    return orders
      .filter((order) => order.status === "CONFIRMED")
      .map((order) => order.orderNumber)
      .join(", ")
  }, [orders])

  function onDelete() {
    if (hasConfirmedOrders) {
      toast.error(`Cannot delete confirmed orders: ${confirmedOrderNumbers}`)
      return
    }

    startDeleteTransition(async () => {
      const { error } = await deleteOrders({
        ids: orders.map((order) => order.id),
      })

      if (error) {
        toast.error(error)
        return
      }

      props.onOpenChange?.(false)
      toast.success("Orders deleted successfully")
      onSuccess?.()
    })
  }

  return (
    <Dialog {...props}>
      {showTrigger ? (
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={hasConfirmedOrders}
            title={
              hasConfirmedOrders
                ? `Cannot delete confirmed orders: ${confirmedOrderNumbers}`
                : undefined
            }
          >
            <Trash2 className="mr-2 size-4" aria-hidden="true" />
            Delete ({orders.length})
          </Button>
        </DialogTrigger>
      ) : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you absolutely sure?</DialogTitle>
          <DialogDescription>
            {hasConfirmedOrders ? (
              <>
                Cannot delete confirmed orders:{" "}
                <span className="font-medium text-destructive">
                  {confirmedOrderNumbers}
                </span>
                .
                <br />
                Only not confirmed orders can be deleted. Confirmed orders must
                be reverted to not confirmed status first.
              </>
            ) : (
              <>
                This action cannot be undone. This will permanently delete{" "}
                <span className="font-medium">{orders.length}</span>
                {orders.length === 1 ? " order" : " orders"} and all associated
                order items from our servers.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:space-x-0">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            aria-label="Delete selected rows"
            variant="destructive"
            onClick={onDelete}
            disabled={isDeletePending}
          >
            {isDeletePending && (
              <div className="mr-2 size-4 animate-spin rounded-full border-2 border-background border-t-foreground" />
            )}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
