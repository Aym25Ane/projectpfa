"use client"

import * as React from "react"
import { toast } from "sonner"
import { CheckCircle, Loader2 } from "lucide-react"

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
import { unblacklistCustomer } from "../_lib/actions"

interface UnblacklistCustomerDialogProps {
  customer: CustomerTableData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function UnblacklistCustomerDialog({
  customer,
  open,
  onOpenChange,
}: UnblacklistCustomerDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  function handleUnblacklist() {
    if (!customer) return

    startTransition(async () => {
      const result = await unblacklistCustomer({
        id: customer.id,
      })

      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success(result.success)
        onOpenChange(false)
      }
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-500" />
            Remove from Blacklist
          </AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to remove{" "}
            <span className="font-medium">
              {customer?.name || customer?.phone}
            </span>{" "}
            from the blacklist? They will be able to place orders again.
            {customer?.blacklistReason && (
              <span className="mt-2 block text-sm">
                <span className="font-medium">Original reason:</span>{" "}
                {customer.blacklistReason}
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleUnblacklist}
            disabled={isPending}
            className="bg-green-600 hover:bg-green-700"
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Remove from Blacklist
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
