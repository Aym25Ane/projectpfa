"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Loader2,
  Truck,
} from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { OrderWithRelations } from "../../_components/orders-table-columns"

import { exportTableToCSV } from "@/lib/export"
import { getErrorMessage } from "@/lib/handle-error"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { returnToConfirmed, updateOrders } from "../../_lib/actions"
import { DeliveryRoutingDialog } from "./delivery-routing-dialog"

interface ProcessingOrdersActionBarProps {
  table: Table<OrderWithRelations>
  dictionary?: Record<string, any>
}

export function ProcessingOrdersActionBar({
  table,
  dictionary,
}: ProcessingOrdersActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<
    "return" | "delivery" | "force-delivery" | null
  >(null)
  const [showForceDialog, setShowForceDialog] = React.useState(false)
  const [showRoutingDialog, setShowRoutingDialog] = React.useState(false)

  const handleForceToDelivery = () => {
    setCurrentAction("force-delivery")
    startTransition(async () => {
      const ids = rows.map((row) => row.original.id)
      const { error } = await updateOrders({
        ids,
        status: "IN_DELIVERY",
      })

      if (error) {
        toast.error(getErrorMessage(error))
        setShowForceDialog(false)
        return
      }

      toast.success(
        (
          dictionary?.toasts?.forcedToDelivery ??
          "{count} order(s) manually set to IN_DELIVERY status"
        ).replace("{count}", String(ids.length))
      )
      table.toggleAllRowsSelected(false)
      setShowForceDialog(false)
    })
  }

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />

      <PermissionGate permission="orders:update">
        <DataTableActionBarAction
          tooltip={dictionary?.sendToDelivery ?? "Send to Delivery"}
          isPending={isPending}
          onClick={() => setShowRoutingDialog(true)}
        >
          <Truck />
        </DataTableActionBarAction>
      </PermissionGate>

      <DeliveryRoutingDialog
        open={showRoutingDialog}
        onOpenChange={setShowRoutingDialog}
        orders={rows.map((row) => row.original)}
        onComplete={() => table.toggleAllRowsSelected(false)}
      />

      <PermissionGate permission="orders:update">
        <DataTableActionBarAction
          tooltip={dictionary?.returnToConfirmed ?? "Return to Confirmed"}
          isPending={isPending && currentAction === "return"}
          onClick={() => {
            setCurrentAction("return")
            startTransition(async () => {
              const ids = rows.map((row) => row.original.id)
              const { error } = await returnToConfirmed({ ids })

              if (error) {
                toast.error(getErrorMessage(error))
                return
              }

              toast.success(
                (
                  dictionary?.toasts?.returnedToConfirmed ??
                  "{count} order(s) returned to confirmed"
                ).replace("{count}", String(ids.length))
              )
              table.toggleAllRowsSelected(false)
            })
          }}
        >
          <ArrowLeft />
        </DataTableActionBarAction>
      </PermissionGate>

      <PermissionGate permission="orders:view">
        <DataTableActionBarAction
          tooltip={dictionary?.export ?? "Export"}
          onClick={() =>
            exportTableToCSV(table, {
              filename: "processing-orders",
              excludeColumns: ["select", "actions"],
            })
          }
        >
          <Download />
        </DataTableActionBarAction>
      </PermissionGate>

      <PermissionGate permission="orders:update">
        <AlertDialog open={showForceDialog} onOpenChange={setShowForceDialog}>
          <AlertDialogTrigger asChild>
            <DataTableActionBarAction
              tooltip={dictionary?.forceStatus ?? "Force Status"}
              isPending={isPending}
              onClick={() => setShowForceDialog(true)}
            >
              <AlertTriangle />
            </DataTableActionBarAction>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="size-5" />
                {dictionary?.forceDialog?.title ?? "Manual Status Override"}
              </AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>
                    {(
                      dictionary?.forceDialog?.description ??
                      "You are about to manually set {count} order(s) to IN_DELIVERY status without going through the delivery company integration."
                    ).replace("{count}", String(rows.length))}
                  </p>
                  <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
                    <p className="font-semibold text-destructive">
                      {dictionary?.forceDialog?.warningTitle ??
                        "Important Warning:"}
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                      <li>
                        {dictionary?.forceDialog?.warning1 ??
                          "Only use this if the order already exists in the delivery company system (e.g., Ozone Express)"}
                      </li>
                      <li>
                        {dictionary?.forceDialog?.warning2 ??
                          "This action will NOT create a parcel in the delivery company"}
                      </li>
                      <li>
                        {dictionary?.forceDialog?.warning3 ??
                          "This is typically used to fix sync issues where the parcel was created but our system wasn't updated"}
                      </li>
                      <li>
                        {dictionary?.forceDialog?.warning4 ??
                          "The order will appear in the delivery list but may lack tracking information"}
                      </li>
                    </ul>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {dictionary?.forceDialog?.confirmQuestion ??
                      "Are you absolutely sure these orders are already in delivery?"}
                  </p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>
                {dictionary?.forceDialog?.cancel ?? "Cancel"}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleForceToDelivery}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isPending}
              >
                {isPending && currentAction === "force-delivery" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                {dictionary?.forceDialog?.confirm ??
                  "Yes, Force to IN_DELIVERY"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PermissionGate>
    </DataTableActionBar>
  )
}
