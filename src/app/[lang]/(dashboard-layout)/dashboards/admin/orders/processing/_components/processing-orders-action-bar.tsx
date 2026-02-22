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
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"
import { returnToConfirmed, updateOrders } from "../../_lib/actions"
import { DeliveryRoutingDialog } from "./delivery-routing-dialog"

interface ProcessingOrdersActionBarProps {
  table: Table<OrderWithRelations>
}

export function ProcessingOrdersActionBar({
  table,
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

      toast.success(`${ids.length} order(s) manually set to IN_DELIVERY status`)
      table.toggleAllRowsSelected(false)
      setShowForceDialog(false)
    })
  }

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <div className="flex items-center gap-2">
        <PermissionGate permission="orders:update">
          <Button
            variant="default"
            size="sm"
            disabled={isPending}
            onClick={() => setShowRoutingDialog(true)}
          >
            <Truck className="mr-2 size-4" />
            Send to Delivery
          </Button>
        </PermissionGate>

        <DeliveryRoutingDialog
          open={showRoutingDialog}
          onOpenChange={setShowRoutingDialog}
          orders={rows.map((row) => row.original)}
          onComplete={() => table.toggleAllRowsSelected(false)}
        />

        <PermissionGate permission="orders:update">
          <Button
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => {
              setCurrentAction("return")
              startTransition(async () => {
                const ids = rows.map((row) => row.original.id)
                const { error } = await returnToConfirmed({ ids })

                if (error) {
                  toast.error(getErrorMessage(error))
                  return
                }

                toast.success(`${ids.length} order(s) returned to confirmed`)
                table.toggleAllRowsSelected(false)
              })
            }}
          >
            {isPending && currentAction === "return" ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <ArrowLeft className="mr-2 size-4" />
            )}
            Return to Confirmed
          </Button>
        </PermissionGate>

        <PermissionGate permission="orders:view">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              exportTableToCSV(table, {
                filename: "processing-orders",
                excludeColumns: ["select", "actions"],
              })
            }
          >
            <Download className="mr-2 size-4" />
            Export
          </Button>
        </PermissionGate>

        {/* Manual Force to Delivery - Admin only emergency action */}
        <PermissionGate permission="orders:update">
          <AlertDialog open={showForceDialog} onOpenChange={setShowForceDialog}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" disabled={isPending}>
                {isPending && currentAction === "force-delivery" ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <AlertTriangle className="mr-2 size-4" />
                )}
                Force Status
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-5" />
                  Manual Status Override
                </AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <p>
                      You are about to{" "}
                      <strong className="text-foreground">
                        manually set {rows.length} order(s) to IN_DELIVERY
                        status
                      </strong>{" "}
                      without going through the delivery company integration.
                    </p>
                    <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
                      <p className="font-semibold text-destructive">
                        ⚠️ Important Warning:
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                        <li>
                          Only use this if the order already exists in the
                          delivery company system (e.g., Ozone Express)
                        </li>
                        <li>
                          This action will NOT create a parcel in the delivery
                          company
                        </li>
                        <li>
                          This is typically used to fix sync issues where the
                          parcel was created but our system wasn&apos;t updated
                        </li>
                        <li>
                          The order will appear in the delivery list but may
                          lack tracking information
                        </li>
                      </ul>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      Are you absolutely sure these orders are already in
                      delivery?
                    </p>
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleForceToDelivery}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  disabled={isPending}
                >
                  {isPending && currentAction === "force-delivery" ? (
                    <Loader2 className="mr-2 size-4 animate-spin" />
                  ) : null}
                  Yes, Force to IN_DELIVERY
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </PermissionGate>
      </div>

      <span className="text-sm text-muted-foreground">
        {rows.length} order(s) selected
      </span>
    </DataTableActionBar>
  )
}
