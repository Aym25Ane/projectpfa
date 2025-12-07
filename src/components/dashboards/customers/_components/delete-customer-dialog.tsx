"use client"

import * as React from "react"
import { toast } from "sonner"
import { AlertTriangle, Loader2, Trash2 } from "lucide-react"

import type { CustomerTableData } from "../_lib/types"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { deleteCustomers } from "../_lib/actions"

interface DeleteCustomerDialogProps {
  customer: CustomerTableData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteCustomerDialog({
  customer,
  open,
  onOpenChange,
}: DeleteCustomerDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  function handleDelete() {
    if (!customer) return

    startTransition(async () => {
      const result = await deleteCustomers({
        ids: [customer.id],
      })

      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success(result.success)
        onOpenChange(false)
      }
    })
  }

  const hasTransactions =
    customer && (customer._count.orders > 0 || customer._count.posSales > 0)

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-destructive" />
            Delete Customer
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              {hasTransactions ? (
                <div className="flex items-start gap-2 text-orange-600 bg-orange-50 p-3 rounded-md">
                  <AlertTriangle className="h-5 w-5 mt-0.5" />
                  <div>
                    <p className="font-medium">Cannot delete this customer</p>
                    <p className="text-sm">
                      This customer has existing orders or sales and cannot be
                      deleted. Consider blacklisting them instead.
                    </p>
                  </div>
                </div>
              ) : (
                <p>
                  Are you sure you want to delete{" "}
                  <span className="font-medium">
                    {customer?.name || customer?.phone}
                  </span>
                  ? This action cannot be undone.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          {!hasTransactions && (
            <AlertDialogAction
              onClick={handleDelete}
              disabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete Customer
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
