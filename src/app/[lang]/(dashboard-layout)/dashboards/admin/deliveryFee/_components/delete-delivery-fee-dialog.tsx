"use client"

import * as React from "react"
import { toast } from "sonner"
import { Loader2, Trash } from "lucide-react"

import type { Row } from "@tanstack/react-table"
import type { DeliveryFeeWithRelations } from "../types"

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
import { bulkDeleteDeliveryFees, deleteDeliveryFee } from "../_lib/actions"

interface DeleteDeliveryFeesDialogProps
  extends React.ComponentPropsWithoutRef<typeof Dialog> {
  deliveryFees: Row<DeliveryFeeWithRelations>["original"][]
  showTrigger?: boolean
  onSuccess?: () => void
}

export function DeleteDeliveryFeesDialog({
  deliveryFees,
  showTrigger = true,
  onSuccess,
  ...props
}: DeleteDeliveryFeesDialogProps) {
  const [isDeletePending, setIsDeletePending] = React.useState(false)

  async function onDelete() {
    setIsDeletePending(true)

    const { error } =
      deliveryFees.length === 1
        ? await deleteDeliveryFee({ id: deliveryFees[0]!.id })
        : await bulkDeleteDeliveryFees({
            ids: deliveryFees.map((deliveryFee) => deliveryFee.id),
          })

    if (error) {
      toast.error(error)
      setIsDeletePending(false)
      return
    }

    props.onOpenChange?.(false)
    toast.success(
      `Delivery fee${deliveryFees.length === 1 ? "" : "s"} deleted successfully`
    )
    onSuccess?.()
    setIsDeletePending(false)
  }

  return (
    <Dialog {...props}>
      {showTrigger ? (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Trash className="mr-2 size-4" />
            Delete ({deliveryFees.length})
          </Button>
        </DialogTrigger>
      ) : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you absolutely sure?</DialogTitle>
          <DialogDescription>
            This action cannot be undone. This will permanently delete{" "}
            <span className="font-medium">{deliveryFees.length}</span>
            {deliveryFees.length === 1
              ? " delivery fee"
              : " delivery fees"}{" "}
            from our servers.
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
              <Loader2
                className="mr-2 size-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
