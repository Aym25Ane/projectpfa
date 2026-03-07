"use client"

import * as React from "react"
import { Loader2, RefreshCw } from "lucide-react"
import { toast } from "sonner"

import { syncAllActiveDeliveryStatuses } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  SyncResultsDialog,
} from "./sync-results-dialog"
import type { SyncResultsData } from "./sync-results-dialog"

export function SyncAllActiveButton() {
  const [isSyncing, startSyncTransition] = React.useTransition()
  const [syncResults, setSyncResults] = React.useState<SyncResultsData | null>(
    null
  )

  const handleSyncAll = () => {
    startSyncTransition(async () => {
      const result = await syncAllActiveDeliveryStatuses()

      if (!result.success) {
        toast.error(result.error ?? "Failed to sync statuses")
        return
      }

      const { updated, unchanged, failed, total } = result.data!
      setSyncResults(result.data!)

      if (total === 0) {
        toast.info("No active external deliveries found to sync")
        return
      }

      if (updated > 0 && failed === 0) {
        toast.success(
          `${updated} of ${total} status(es) updated${unchanged > 0 ? `, ${unchanged} unchanged` : ""}`
        )
      } else if (updated > 0 && failed > 0) {
        toast.warning(
          `${updated} updated, ${failed} failed out of ${total} — check details`
        )
      } else if (updated === 0 && unchanged > 0) {
        toast.info(`All ${unchanged} status(es) already up to date`)
      } else {
        toast.error(`${failed} of ${total} order(s) failed — check details`)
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
        {isSyncing ? "Syncing..." : "Sync All Active"}
      </Button>

      <SyncResultsDialog
        results={syncResults}
        onClose={() => setSyncResults(null)}
      />
    </PermissionGate>
  )
}
