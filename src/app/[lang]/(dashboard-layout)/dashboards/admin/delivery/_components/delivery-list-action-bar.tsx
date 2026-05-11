"use client"

import * as React from "react"
import {
  createDeliveryNoteBL,
  syncDeliveryStatusesFromAPI,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import {
  formatDeliveryCopy,
  getLocalizedDeliveryStatusLabel,
} from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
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

import { useDashboardDeliveryI18n } from "@/components/delivery/dashboard-delivery-i18n-provider"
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
  dictionary?: Record<string, any>
}

export function DeliveryListActionBar({
  table,
  dictionary,
}: DeliveryListActionBarProps) {
  const legacyCopy = dictionary?.legacyActionBar ?? {}
  const syncResultsCopy = dictionary?.syncResults ?? {}
  const { locale, dictionary: deliveryDictionary } = useDashboardDeliveryI18n()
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
        toast.error(result.error ?? legacyCopy.syncFailed ?? "Failed to sync statuses")
        return
      }

      const { updated, unchanged, failed } = result.data!
      setSyncResults(result.data!)

      if (updated > 0 && failed === 0) {
        toast.success(
          unchanged > 0
            ? formatDeliveryCopy(
                legacyCopy.syncUpdatedWithUnchanged ??
                  "{updated} status(es) updated, {unchanged} unchanged",
                { updated, unchanged }
              )
            : formatDeliveryCopy(
                legacyCopy.syncUpdated ?? "{updated} status(es) updated",
                { updated }
              )
        )
      } else if (updated > 0 && failed > 0) {
        toast.warning(
          formatDeliveryCopy(
            legacyCopy.syncUpdatedWithFailed ??
              "{updated} updated, {failed} failed — check details",
            { updated, failed }
          )
        )
      } else if (updated === 0 && unchanged > 0) {
        toast.info(
          formatDeliveryCopy(
            legacyCopy.syncAllUpToDate ??
              "All {unchanged} status(es) already up to date",
            { unchanged }
          )
        )
      } else {
        toast.error(
          formatDeliveryCopy(
            legacyCopy.syncOrdersFailed ??
              "{failed} order(s) failed — check details",
            { failed }
          )
        )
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
                    formatDeliveryCopy(
                      legacyCopy.blCreated ??
                        "BL {ref} created with {count} parcel(s)",
                      {
                        ref: deliveryNoteRef,
                        count,
                      }
                    ),
                    {
                      action: {
                        label:
                          legacyCopy.downloadPdf ?? "Download PDF",
                        onClick: () => window.open(pdfUrls.standard, "_blank"),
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
              {legacyCopy.createBL ?? "Create BL"}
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
              {legacyCopy.syncStatus ?? "Sync Status"}
            </Button>
          </PermissionGate>

          <PermissionGate permission="delivery:manage">
            {lastBL && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <FileText className="size-4" />
                    {formatDeliveryCopy(legacyCopy.blRef ?? "BL: {ref}", {
                      ref: lastBL.ref,
                    })}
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
                      {legacyCopy.downloadPdf ?? "Download PDF"}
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
                      {dictionary?.legacyColumns?.labelsA4 ?? "Labels A4"}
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
                      {dictionary?.legacyColumns?.labels10x10 ?? "Labels 10x10cm"}
                      <ExternalLink className="ml-auto size-3" />
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </PermissionGate>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            {formatDeliveryCopy(
              legacyCopy.selectionSummary ?? "{count} parcel(s) selected",
              { count: rows.length }
            )}
          </span>
          {!canCreateBL && rows.length > 0 && (
            <span className="text-destructive">
              {!allNewParcel &&
                `• ${legacyCopy.onlyNewParcel ?? "Only NEW_PARCEL status allowed"} `}
              {hasExistingBL &&
                `• ${legacyCopy.alreadyHasBL ?? "Some already have BL"} `}
              {!sameCompany &&
                `• ${legacyCopy.mixedCompanies ?? "Mixed companies"} `}
            </span>
          )}
        </div>
      </DataTableActionBar>

      {/* Sync Results Dialog */}
      <SyncResultsDialog
        results={syncResults}
        onClose={() => setSyncResults(null)}
        title={syncResultsCopy.title ?? legacyCopy.syncDialogTitle}
        dictionary={syncResultsCopy}
        locale={locale}
        deliveryDictionary={deliveryDictionary}
      />
    </>
  )
}

// ─── Sync Results Dialog ──────────────────────────────────────────────────

function SyncResultsDialog({
  results,
  onClose,
  title,
  dictionary,
  locale,
  deliveryDictionary,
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
  title?: string
  dictionary?: Record<string, any>
  locale: string
  deliveryDictionary: NonNullable<
    ReturnType<typeof useDashboardDeliveryI18n>["dictionary"]
  >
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
            {title ?? "API Status Sync Results"}
          </DialogTitle>
          <DialogDescription>
            {results.updated > 0 && (
              <Badge
                variant="secondary"
                className="mr-1.5 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
              >
                <Check className="mr-1 h-3 w-3" />
                {formatDeliveryCopy(
                  dictionary?.updated ?? "{count} updated",
                  { count: results.updated }
                )}
              </Badge>
            )}
            {results.unchanged > 0 && (
              <Badge variant="secondary" className="mr-1.5">
                {formatDeliveryCopy(
                  dictionary?.unchanged ?? "{count} unchanged",
                  { count: results.unchanged }
                )}
              </Badge>
            )}
            {results.failed > 0 && (
              <Badge
                variant="secondary"
                className="bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
              >
                <XCircle className="mr-1 h-3 w-3" />
                {formatDeliveryCopy(dictionary?.failed ?? "{count} failed", {
                  count: results.failed,
                })}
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
                      {r.previousStatus
                        ? getLocalizedDeliveryStatusLabel(
                            r.previousStatus,
                            locale,
                            deliveryDictionary
                          )
                        : "—"}{" "}
                      →{" "}
                      {r.newStatus
                        ? getLocalizedDeliveryStatusLabel(
                            r.newStatus,
                            locale,
                            deliveryDictionary
                          )
                        : "—"}
                      {r.externalStatus && (
                        <span className="text-muted-foreground ml-1">
                          ({r.externalStatus})
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-muted-foreground mt-0.5">
                      {formatDeliveryCopy(
                        dictionary?.already ?? "Already {status}",
                        {
                          status: r.newStatus
                            ? getLocalizedDeliveryStatusLabel(
                                r.newStatus,
                                locale,
                                deliveryDictionary
                              )
                            : "—",
                        }
                      )}
                      {r.externalStatus && ` (${r.externalStatus})`}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button onClick={onClose}>{dictionary?.close ?? "Close"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
