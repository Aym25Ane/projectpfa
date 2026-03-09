"use client"

import * as React from "react"
import {
  createDeliveryNoteBL,
  syncDeliveryStatusesFromAPI,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import {
  AlertCircle,
  Check,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { DeliveryOrderRow } from "./delivery-table-columns"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea } from "@/components/ui/scroll-area"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTableActionBar } from "@/components/data-table/data-table-action-bar"

interface DeliveryListActionBarProps {
  table: Table<DeliveryOrderRow>
}

export function DeliveryListActionBar({ table }: DeliveryListActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [isSyncing, startSyncTransition] = React.useTransition()
  const [lastBL, setLastBL] = React.useState<{
    ref: string
    pdfUrls: {
      standard: string
      labelsA4: string
      labels10x10: string
    }
  } | null>(null)
  const [syncResults, setSyncResults] = React.useState<{
    updated: number
    unchanged: number
    failed: number
    results: Array<{
      deliveryOrderId: string
      trackingNumber: string
      success: boolean
      previousStatus?: string
      newStatus?: string
      externalStatus?: string
      error?: string
    }>
  } | null>(null)

  // Check if all selected rows are NEW_PARCEL status
  const allNewParcel = rows.every(
    (row) => row.original.currentInternalStatus === "NEW_PARCEL"
  )

  // Check if any selected rows already have a BL
  const hasExistingBL = rows.some((row) => row.original.deliveryNoteRef)

  // Check if all rows belong to same company
  const companies = new Set(rows.map((row) => row.original.company?.id))
  const sameCompany = companies.size <= 1

  const canCreateBL =
    allNewParcel && !hasExistingBL && sameCompany && rows.length > 0

  // Check if any selected rows have a tracking number (needed for API sync)
  const hasTrackingNumbers = rows.some(
    (row) => row.original.trackingNumber || row.original.externalOrderId
  )

  const handleSyncStatus = () => {
    startSyncTransition(async () => {
      const ids = rows.map((row) => row.original.id)
      const result = await syncDeliveryStatusesFromAPI({
        deliveryOrderIds: ids,
      })

      if (!result.success) {
        toast.error(result.error ?? "Failed to sync statuses")
        return
      }

      const { updated, unchanged, failed } = result.data!
      setSyncResults(result.data!)

      if (updated > 0 && failed === 0) {
        toast.success(
          `${updated} status(es) updated${unchanged > 0 ? `, ${unchanged} unchanged` : ""}`
        )
      } else if (updated > 0 && failed > 0) {
        toast.warning(
          `${updated} updated, ${failed} failed — check details`
        )
      } else if (updated === 0 && unchanged > 0) {
        toast.info(`All ${unchanged} status(es) already up to date`)
      } else {
        toast.error(`${failed} order(s) failed — check details`)
      }
    })
  }

  return (
    <>
      <DataTableActionBar table={table} visible={rows.length > 0}>
        <div className="flex items-center gap-2">
          <PermissionGate permission="delivery:manage">
            <Button
              variant="default"
              size="sm"
              disabled={isPending || !canCreateBL}
              onClick={() => {
                setLastBL(null)
                startTransition(async () => {
                  const ids = rows.map((row) => row.original.id)
                  const result = await createDeliveryNoteBL({
                    deliveryOrderIds: ids,
                  })

                  if (!result.success) {
                    toast.error(result.error ?? "Failed to create BL")
                    return
                  }

                  const { deliveryNoteRef, pdfUrls, count } = result.data!

                  setLastBL({ ref: deliveryNoteRef, pdfUrls })
                  toast.success(
                    `BL ${deliveryNoteRef} created with ${count} parcel(s)`,
                    {
                      action: {
                        label: "Download PDF",
                        onClick: () =>
                          window.open(pdfUrls.standard, "_blank"),
                      },
                      duration: 15000,
                    }
                  )
                  table.toggleAllRowsSelected(false)
                })
              }}
            >
              {isPending ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <FileText className="mr-2 size-4" />
              )}
              Create BL
            </Button>
          </PermissionGate>

          <PermissionGate permission="delivery:manage">
            <Button
              variant="outline"
              size="sm"
              disabled={isSyncing || !hasTrackingNumbers}
              onClick={handleSyncStatus}
            >
              {isSyncing ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 size-4" />
              )}
              Sync Status
            </Button>
          </PermissionGate>

          <PermissionGate permission="delivery:manage">
            {lastBL && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <FileText className="size-4" />
                    BL: {lastBL.ref}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem asChild>
                    <a
                      href={lastBL.pdfUrls.standard}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="mr-2 size-4" />
                      Download PDF
                      <ExternalLink className="ml-auto size-3" />
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a
                      href={lastBL.pdfUrls.labelsA4}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="mr-2 size-4" />
                      Labels A4
                      <ExternalLink className="ml-auto size-3" />
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a
                      href={lastBL.pdfUrls.labels10x10}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Download className="mr-2 size-4" />
                      Labels 10x10cm
                      <ExternalLink className="ml-auto size-3" />
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </PermissionGate>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{rows.length} parcel(s) selected</span>
          {!canCreateBL && rows.length > 0 && (
            <span className="text-destructive">
              {!allNewParcel && "• Only NEW_PARCEL status allowed "}
              {hasExistingBL && "• Some already have BL "}
              {!sameCompany && "• Mixed companies "}
            </span>
          )}
        </div>
      </DataTableActionBar>

      {/* Sync Results Dialog */}
      <SyncResultsDialog
        results={syncResults}
        onClose={() => setSyncResults(null)}
      />
    </>
  )
}

// ─── Sync Results Dialog ──────────────────────────────────────────────────

function SyncResultsDialog({
  results,
  onClose,
}: {
  results: {
    updated: number
    unchanged: number
    failed: number
    results: Array<{
      deliveryOrderId: string
      trackingNumber: string
      success: boolean
      previousStatus?: string
      newStatus?: string
      externalStatus?: string
      error?: string
    }>
  } | null
  onClose: () => void
}) {
  if (!results) return null

  const hasChanges = results.updated > 0 || results.failed > 0

  // Don't show dialog if everything is unchanged (already showed toast)
  if (!hasChanges) return null

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="w-[600px] max-w-[95vw] max-h-[80vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            API Status Sync Results
          </DialogTitle>
          <DialogDescription>
            {results.updated > 0 && (
              <Badge
                variant="secondary"
                className="mr-1.5 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
              >
                <Check className="mr-1 h-3 w-3" />
                {results.updated} updated
              </Badge>
            )}
            {results.unchanged > 0 && (
              <Badge variant="secondary" className="mr-1.5">
                {results.unchanged} unchanged
              </Badge>
            )}
            {results.failed > 0 && (
              <Badge
                variant="secondary"
                className="bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
              >
                <XCircle className="mr-1 h-3 w-3" />
                {results.failed} failed
              </Badge>
            )}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0 max-h-[60vh]">
          <div className="space-y-1.5 pr-4">
            {results.results.map((r) => (
              <div
                key={r.deliveryOrderId}
                className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                  r.error
                    ? "border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20"
                    : r.previousStatus !== r.newStatus
                      ? "border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-950/20"
                      : "border-muted"
                }`}
              >
                {r.error ? (
                  <AlertCircle className="h-3.5 w-3.5 mt-0.5 text-red-500 shrink-0" />
                ) : r.previousStatus !== r.newStatus ? (
                  <Check className="h-3.5 w-3.5 mt-0.5 text-green-600 shrink-0" />
                ) : (
                  <Check className="h-3.5 w-3.5 mt-0.5 text-muted-foreground shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <span className="font-mono font-medium">
                    {r.trackingNumber || "—"}
                  </span>
                  {r.error ? (
                    <p className="text-red-600 dark:text-red-400 mt-0.5">
                      {r.error}
                    </p>
                  ) : r.previousStatus !== r.newStatus ? (
                    <p className="text-green-700 dark:text-green-400 mt-0.5">
                      {r.previousStatus} → {r.newStatus}
                      {r.externalStatus && (
                        <span className="text-muted-foreground ml-1">
                          ({r.externalStatus})
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-muted-foreground mt-0.5">
                      Already {r.newStatus}
                      {r.externalStatus && ` (${r.externalStatus})`}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
