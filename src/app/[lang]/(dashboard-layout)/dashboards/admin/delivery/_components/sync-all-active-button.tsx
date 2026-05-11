"use client"

import * as React from "react"
import { syncAllActiveDeliveryStatuses } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { toast } from "sonner"
import { Loader2, RefreshCw } from "lucide-react"

import type { SyncResultsData } from "./sync-results-dialog"

import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { SyncResultsDialog } from "./sync-results-dialog"
import { formatDeliveryCopy } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"

export function SyncAllActiveButton({
  dictionary,
  syncResultsDictionary,
}: {
  dictionary?: Record<string, string>
  syncResultsDictionary?: Record<string, string>
}) {
  const [isSyncing, startSyncTransition] = React.useTransition()
  const [syncResults, setSyncResults] = React.useState<SyncResultsData | null>(
    null
  )

  const handleSyncAll = () => {
    startSyncTransition(async () => {
      const result = await syncAllActiveDeliveryStatuses()

      if (!result.success) {
        toast.error(result.error ?? dictionary?.syncFailed ?? "Failed to sync statuses")
        return
      }

      const { updated, unchanged, failed, total } = result.data!
      setSyncResults(result.data!)

      if (total === 0) {
        toast.info(
          dictionary?.noneFound ?? "No active external deliveries found to sync"
        )
        return
      }

      if (updated > 0 && failed === 0) {
        toast.success(
          unchanged > 0
            ? formatDeliveryCopy(
                dictionary?.updatedWithUnchanged ??
                  "{updated} of {total} status(es) updated, {unchanged} unchanged",
                { updated, total, unchanged }
              )
            : formatDeliveryCopy(
                dictionary?.updated ??
                  "{updated} of {total} status(es) updated",
                { updated, total }
              )
        )
      } else if (updated > 0 && failed > 0) {
        toast.warning(
          formatDeliveryCopy(
            dictionary?.updatedWithFailed ??
              "{updated} updated, {failed} failed out of {total} — check details",
            { updated, failed, total }
          )
        )
      } else if (updated === 0 && unchanged > 0) {
        toast.info(
          formatDeliveryCopy(
            dictionary?.allUpToDate ?? "All {unchanged} status(es) already up to date",
            { unchanged }
          )
        )
      } else {
        toast.error(
          formatDeliveryCopy(
            dictionary?.failed ?? "{failed} of {total} order(s) failed — check details",
            { failed, total }
          )
        )
      }
    })
  }

  return (
    <PermissionGate permission="delivery:manage">
      <Button
        variant="outline"
        size="sm"
        disabled={isSyncing}
        onClick={handleSyncAll}
        className="gap-2"
      >
        {isSyncing ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <RefreshCw className="size-4" />
        )}
        {isSyncing
          ? dictionary?.syncing ?? "Syncing..."
          : dictionary?.syncAllActive ?? "Sync All Active"}
      </Button>

      <SyncResultsDialog
        results={syncResults}
        onClose={() => setSyncResults(null)}
        dictionary={syncResultsDictionary}
      />
    </PermissionGate>
  )
}
