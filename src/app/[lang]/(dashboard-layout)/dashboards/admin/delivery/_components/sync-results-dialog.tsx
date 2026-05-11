"use client"

import { AlertCircle, Check, RefreshCw, XCircle } from "lucide-react"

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
import { ScrollArea } from "@/components/ui/scroll-area"

export interface SyncResultsData {
  updated: number
  unchanged: number
  failed: number
  total?: number
  results: Array<{
    deliveryOrderId: string
    trackingNumber: string
    success: boolean
    previousStatus?: string
    newStatus?: string
    externalStatus?: string
    error?: string
  }>
}

interface SyncResultsDialogProps {
  results: SyncResultsData | null
  onClose: () => void
  dictionary?: Record<string, string>
}

export function SyncResultsDialog({
  results,
  onClose,
  dictionary,
}: SyncResultsDialogProps) {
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
            {dictionary?.title ?? "API Status Sync Results"}
          </DialogTitle>
          <DialogDescription>
            {results.total != null && (
              <Badge variant="secondary" className="mr-1.5">
                {(dictionary?.polled ?? "{count} polled").replace(
                  "{count}",
                  String(results.total)
                )}
              </Badge>
            )}
            {results.updated > 0 && (
              <Badge
                variant="secondary"
                className="mr-1.5 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300"
              >
                <Check className="mr-1 h-3 w-3" />
                {(dictionary?.updated ?? "{count} updated").replace(
                  "{count}",
                  String(results.updated)
                )}
              </Badge>
            )}
            {results.unchanged > 0 && (
              <Badge variant="secondary" className="mr-1.5">
                {(dictionary?.unchanged ?? "{count} unchanged").replace(
                  "{count}",
                  String(results.unchanged)
                )}
              </Badge>
            )}
            {results.failed > 0 && (
              <Badge
                variant="secondary"
                className="bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
              >
                <XCircle className="mr-1 h-3 w-3" />
                {(dictionary?.failed ?? "{count} failed").replace(
                  "{count}",
                  String(results.failed)
                )}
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
                      {(dictionary?.already ?? "Already {status}").replace(
                        "{status}",
                        String(r.newStatus)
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
