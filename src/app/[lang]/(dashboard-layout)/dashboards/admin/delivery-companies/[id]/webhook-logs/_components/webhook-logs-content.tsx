"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  CheckCircle,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react"

import type { DeliveryWebhookLog } from "@prisma/client"

import { cn, formatDistance } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  cleanupOldWebhookLogs,
  retryAllFailedWebhooks,
  retryWebhookAction,
} from "../_lib/actions"

interface WebhookStats {
  last24h: {
    total: number
    processed: number
    errors: number
    successRate: number
  }
  last7d: {
    total: number
    processed: number
    errors: number
    successRate: number
  }
  pending: number
}

interface WebhookLogsContentProps {
  companyId: number
  companyCode: string
  companyName: string
  initialLogs: DeliveryWebhookLog[]
  initialStats: WebhookStats
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export function WebhookLogsContent({
  companyId,
  companyCode,
  companyName,
  initialLogs,
  initialStats,
  pagination,
}: WebhookLogsContentProps) {
  const [logs, setLogs] = React.useState(initialLogs)
  const [stats] = React.useState(initialStats)
  const [search, setSearch] = React.useState("")
  const [isRetrying, setIsRetrying] = React.useState(false)
  const [selectedLog, setSelectedLog] =
    React.useState<DeliveryWebhookLog | null>(null)
  const [retryingLogId, setRetryingLogId] = React.useState<string | null>(null)

  const webhookUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/api/webhooks/delivery/${companyCode}`

  const handleRetry = async (logId: string) => {
    setRetryingLogId(logId)
    try {
      const result = await retryWebhookAction(logId)
      if (result.success) {
        toast.success("Webhook retried successfully", {
          description: `Status updated to ${(result.data as { newStatus?: string })?.newStatus}`,
        })
        // Update local state
        setLogs((prev) =>
          prev.map((log) =>
            log.id === logId
              ? { ...log, processed: true, processedAt: new Date() }
              : log
          )
        )
      } else {
        toast.error("Retry failed", { description: result.error })
      }
    } finally {
      setRetryingLogId(null)
    }
  }

  const handleRetryAll = async () => {
    setIsRetrying(true)
    try {
      const result = await retryAllFailedWebhooks(companyId)
      if (result.success) {
        toast.success("Batch retry completed", {
          description: `${result.data?.succeeded} succeeded, ${result.data?.failed} failed`,
        })
        // Refresh page to get updated logs
        window.location.reload()
      } else {
        toast.error("Batch retry failed", { description: result.error })
      }
    } finally {
      setIsRetrying(false)
    }
  }

  const handleCleanup = async () => {
    const result = await cleanupOldWebhookLogs(companyId)
    if (result.success) {
      toast.success("Cleanup completed", {
        description: `Deleted ${result.data?.deleted} old logs`,
      })
      window.location.reload()
    } else {
      toast.error("Cleanup failed", { description: result.error })
    }
  }

  const filteredLogs = logs.filter((log) => {
    if (!search) return true
    const payload = log.payload as Record<string, unknown>
    const searchLower = search.toLowerCase()
    return (
      (payload?.tracking_number as string)
        ?.toLowerCase()
        .includes(searchLower) ||
      (payload?.reference as string)?.toLowerCase().includes(searchLower) ||
      (payload?.status as string)?.toLowerCase().includes(searchLower) ||
      log.errorMessage?.toLowerCase().includes(searchLower)
    )
  })

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Last 24 Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.last24h.total}</div>
            <p className="text-xs text-muted-foreground">
              {stats.last24h.successRate}% success rate
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Last 7 Days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.last7d.total}</div>
            <p className="text-xs text-muted-foreground">
              {stats.last7d.successRate}% success rate
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pending}</div>
            <p className="text-xs text-muted-foreground">
              {stats.pending > 0 ? "Requires attention" : "All processed"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Errors (24h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                "text-2xl font-bold",
                stats.last24h.errors > 0 && "text-red-600"
              )}
            >
              {stats.last24h.errors}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.last24h.errors > 0 ? "Review needed" : "No errors"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Webhook URL */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Webhook Endpoint</CardTitle>
          <CardDescription>
            Configure {companyName} to send status updates to this URL
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded bg-muted px-3 py-2 text-sm font-mono">
              {webhookUrl}
            </code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(webhookUrl)
                toast.success("Copied to clipboard")
              }}
            >
              Copy
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Webhook Logs</CardTitle>
              <CardDescription>
                {pagination.total} total logs • Page {pagination.page} of{" "}
                {pagination.totalPages}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRetryAll}
                disabled={isRetrying || stats.pending === 0}
              >
                {isRetrying ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Retry All Failed
              </Button>
              <Button variant="outline" size="sm" onClick={handleCleanup}>
                <Trash2 className="mr-2 h-4 w-4" />
                Cleanup Old
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by tracking number, status..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Tracking / Reference</TableHead>
                  <TableHead>External Status</TableHead>
                  <TableHead>Received</TableHead>
                  <TableHead>Processed</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Clock className="h-8 w-8" />
                        <p>No webhook logs found</p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => {
                    const payload = log.payload as Record<string, unknown>
                    const trackingNumber = (payload?.tracking_number ??
                      payload?.barcode ??
                      payload?.reference) as string | undefined
                    const externalStatus = payload?.status as string | undefined

                    return (
                      <TableRow key={log.id}>
                        <TableCell>
                          {log.processed ? (
                            log.errorMessage ? (
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge
                                    variant="destructive"
                                    className="gap-1"
                                  >
                                    <XCircle className="h-3 w-3" />
                                    Error
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p className="max-w-xs">{log.errorMessage}</p>
                                </TooltipContent>
                              </Tooltip>
                            ) : (
                              <Badge
                                variant="outline"
                                className="gap-1 text-green-600 border-green-600"
                              >
                                <CheckCircle className="h-3 w-3" />
                                Processed
                              </Badge>
                            )
                          ) : (
                            <Badge variant="secondary" className="gap-1">
                              <Clock className="h-3 w-3" />
                              Pending
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-sm">
                            {trackingNumber ?? "-"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {externalStatus ?? "-"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatDistance(new Date(log.createdAt))}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {log.processedAt
                            ? formatDistance(new Date(log.processedAt))
                            : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setSelectedLog(log)}
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>View Details</TooltipContent>
                            </Tooltip>
                            {!log.processed && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleRetry(log.id)}
                                    disabled={retryingLogId === log.id}
                                  >
                                    {retryingLogId === log.id ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <RefreshCw className="h-4 w-4" />
                                    )}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Retry</TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Log Detail Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Webhook Log Details</DialogTitle>
            <DialogDescription>
              Received{" "}
              {selectedLog && new Date(selectedLog.createdAt).toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <p className="font-medium">
                    {selectedLog.processed ? (
                      selectedLog.errorMessage ? (
                        <span className="text-red-600">Error</span>
                      ) : (
                        <span className="text-green-600">Processed</span>
                      )
                    ) : (
                      <span className="text-amber-600">Pending</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Method</p>
                  <p className="font-medium">{selectedLog.method}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Order ID</p>
                  <p className="font-medium">{selectedLog.orderId ?? "-"}</p>
                </div>
              </div>

              {selectedLog.errorMessage && (
                <div className="rounded-lg bg-red-50 p-4 text-red-800">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    <p className="font-medium">Error</p>
                  </div>
                  <p className="mt-1 text-sm">{selectedLog.errorMessage}</p>
                </div>
              )}

              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">
                  Request Headers
                </p>
                <ScrollArea className="h-32 rounded-lg bg-muted p-4">
                  <pre className="text-xs">
                    {JSON.stringify(selectedLog.headers, null, 2)}
                  </pre>
                </ScrollArea>
              </div>

              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">
                  Request Payload
                </p>
                <ScrollArea className="h-64 rounded-lg bg-muted p-4">
                  <pre className="text-xs">
                    {JSON.stringify(selectedLog.payload, null, 2)}
                  </pre>
                </ScrollArea>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
