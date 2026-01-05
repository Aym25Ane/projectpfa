"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowDownFromLine,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  Download,
  FileText,
  Info,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react"

import type {
  CashAlert,
  CashDashboardData,
  CashManagementDictionary,
  CashWithdrawal,
} from "../_lib/types"

import { cn, formatCurrency } from "@/lib/utils"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import {
  deleteWithdrawal,
  initializeCashBalance,
  recordWithdrawal,
} from "../_lib/actions"

interface CashManagementDashboardProps {
  warehouseId: number
  data: CashDashboardData
  canWithdraw?: boolean
  canSetInitialBalance?: boolean
  warehouseName?: string
  showHeader?: boolean
  periodLabel?: string
  dictionary?: CashManagementDictionary
}

// Default dictionary for fallback (English)
const defaultDictionary: CashManagementDictionary = {
  pageTitle: "Cash Management",
  pageDescription: "Track and manage your warehouse cash flow",
  periodActivity: "Period Activity",
  dateRangeSelector: {
    today: "Today",
    yesterday: "Yesterday",
    last7days: "7 Days",
    last30days: "30 Days",
    thisMonth: "This Month",
    lastMonth: "Last Month",
    allTime: "All Time",
  },
  periodLabels: {
    today: "Today",
    yesterday: "Yesterday",
    last7days: "Last 7 Days",
    last30days: "Last 30 Days",
    thisMonth: "This Month",
    lastMonth: "Last Month",
    allTime: "All Time",
  },
  alerts: {
    error: "Error",
    warning: "Warning",
    info: "Info",
    negativeCash: "Cash on hand is negative. Please verify transactions.",
    highCash:
      "Cash on hand exceeds {threshold} DH. Consider making a withdrawal.",
    noInitialBalance:
      "Initial balance not set. Cash tracking may be inaccurate.",
    largeWithdrawal: "Large withdrawal of {amount} DH recorded.",
  },
  header: {
    since: "Since {date}",
    refresh: "Refresh data",
    export: "Export",
    exportAsCsv: "Export as CSV",
  },
  periodSummary: {
    sales: "{period} Sales",
    withdrawals: "{period} Withdrawals",
    netChange: "{period} Net Change",
  },
  stats: {
    cashOnHand: "Cash on Hand",
    totalCashSales: "Total Cash Sales",
    totalWithdrawn: "Total Withdrawn",
    initialBalance: "Initial Balance",
    transactions: "{count} transactions",
    withdrawalsCount: "{count} withdrawals",
    edit: "Edit",
    setInitialBalance: "Set initial balance",
  },
  cashFlow: {
    title: "Cash Flow Breakdown",
    description: "How your cash balance is calculated",
    initialBalance: "Initial Balance",
    cashSalesNet: "Cash Sales (net)",
    returnsExcluded: "Returns excluded: {amount}",
    withdrawals: "Withdrawals",
    cashRetention: "Cash retention",
  },
  withdrawals: {
    title: "Withdrawals",
    description: "Recent cash withdrawals",
    withdrawButton: "Withdraw",
    noWithdrawals: "No withdrawals recorded yet",
    by: "by",
    delete: "Delete",
  },
  withdrawalStats: {
    title: "Withdrawal Stats",
    description: "Cash withdrawal summary",
    totalWithdrawn: "Total Withdrawn",
    periodWithdrawals: "Today's Withdrawals",
    totalRecords: "Total Records",
    cashRetentionRate: "Cash Retention Rate",
  },
  infoCard: {
    title: "About Cash Management",
    description:
      "This page tracks physical cash only. For complete sales breakdown by payment method, see the {salesReports} page.",
    salesReports: "Sales Reports",
  },
  dialogs: {
    withdraw: {
      title: "Withdraw Cash",
      description: "Record a cash withdrawal. Available: {amount}",
      amountLabel: "Amount (DH)",
      amountPlaceholder: "0.00",
      reasonLabel: "Reason (optional)",
      reasonPlaceholder: "e.g., Daily collection...",
      cancel: "Cancel",
      submit: "Withdraw",
    },
    initialize: {
      titleUpdate: "Update Initial Balance",
      titleCreate: "Initialize Cash Tracking",
      descriptionUpdate: "Update the starting cash amount.",
      descriptionCreate: "Set the starting cash amount.",
      amountLabel: "Initial Balance (DH)",
      amountPlaceholder: "0.00",
      notesLabel: "Notes (optional)",
      notesPlaceholder: "Any notes...",
      cancel: "Cancel",
      submitUpdate: "Update",
      submitCreate: "Initialize",
    },
    deleteWithdrawal: {
      title: "Delete Withdrawal?",
      description:
        "Are you sure you want to delete this withdrawal of {amount}?",
      cancel: "Cancel",
      confirm: "Delete",
    },
  },
  toasts: {
    withdrawalSuccess: "Withdrawal recorded successfully",
    withdrawalError: "Failed to record withdrawal",
    initializeSuccess: "Cash tracking initialized",
    updateSuccess: "Initial balance updated",
    initializeError: "Failed to save",
    deleteSuccess: "Withdrawal deleted successfully",
    deleteError: "Failed to delete withdrawal",
    exportSuccess: "Report exported",
    invalidAmount: "Please enter a valid amount",
    exceedsAvailable: "Withdrawal amount exceeds available cash",
    genericError: "An error occurred",
  },
  export: {
    reportTitle: "Cash Management Report",
    generated: "Generated",
    summary: "Summary",
    periodActivity: "Period Activity",
    withdrawalsSection: "Withdrawals",
    date: "Date",
    amount: "Amount",
    reason: "Reason",
    by: "By",
  },
}

function getAlertIcon(type: CashAlert["type"]) {
  switch (type) {
    case "error":
      return XCircle
    case "warning":
      return AlertTriangle
    case "info":
    default:
      return Info
  }
}

export function CashManagementDashboard({
  warehouseId,
  data,
  canWithdraw = true,
  canSetInitialBalance = true,
  warehouseName,
  showHeader = true,
  periodLabel = "Today",
  dictionary,
}: CashManagementDashboardProps) {
  const router = useRouter()
  // Use provided dictionary or fall back to default, with deep merge for safety
  const t: CashManagementDictionary = {
    ...defaultDictionary,
    ...dictionary,
    dateRangeSelector: {
      ...defaultDictionary.dateRangeSelector,
      ...dictionary?.dateRangeSelector,
    },
    periodLabels: {
      ...defaultDictionary.periodLabels,
      ...dictionary?.periodLabels,
    },
    alerts: { ...defaultDictionary.alerts, ...dictionary?.alerts },
    header: { ...defaultDictionary.header, ...dictionary?.header },
    periodSummary: {
      ...defaultDictionary.periodSummary,
      ...dictionary?.periodSummary,
    },
    stats: { ...defaultDictionary.stats, ...dictionary?.stats },
    cashFlow: { ...defaultDictionary.cashFlow, ...dictionary?.cashFlow },
    withdrawals: {
      ...defaultDictionary.withdrawals,
      ...dictionary?.withdrawals,
    },
    withdrawalStats: {
      ...defaultDictionary.withdrawalStats,
      ...dictionary?.withdrawalStats,
    },
    infoCard: { ...defaultDictionary.infoCard, ...dictionary?.infoCard },
    dialogs: {
      withdraw: {
        ...defaultDictionary.dialogs.withdraw,
        ...dictionary?.dialogs?.withdraw,
      },
      initialize: {
        ...defaultDictionary.dialogs.initialize,
        ...dictionary?.dialogs?.initialize,
      },
      deleteWithdrawal: {
        ...defaultDictionary.dialogs.deleteWithdrawal,
        ...dictionary?.dialogs?.deleteWithdrawal,
      },
    },
    toasts: { ...defaultDictionary.toasts, ...dictionary?.toasts },
    export: { ...defaultDictionary.export, ...dictionary?.export },
  }

  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false)
  const [isInitOpen, setIsInitOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [withdrawAmount, setWithdrawAmount] = useState("")
  const [withdrawReason, setWithdrawReason] = useState("")
  const [initAmount, setInitAmount] = useState(
    data.cashBalance?.initialBalance?.toString() || ""
  )
  const [initNotes, setInitNotes] = useState(data.cashBalance?.notes || "")
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [withdrawalToDelete, setWithdrawalToDelete] =
    useState<CashWithdrawal | null>(null)

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const numAmount = parseFloat(withdrawAmount)
      if (isNaN(numAmount) || numAmount <= 0) {
        toast.error(t.toasts.invalidAmount)
        return
      }
      if (numAmount > data.currentCash) {
        toast.error(t.toasts.exceedsAvailable)
        return
      }
      const result = await recordWithdrawal(warehouseId, {
        amount: numAmount,
        reason: withdrawReason || undefined,
      })
      if (result.success) {
        toast.success(t.toasts.withdrawalSuccess)
        setIsWithdrawOpen(false)
        setWithdrawAmount("")
        setWithdrawReason("")
        router.refresh()
      } else {
        toast.error(result.error || t.toasts.withdrawalError)
      }
    } catch {
      toast.error(t.toasts.genericError)
    } finally {
      setIsLoading(false)
    }
  }

  const handleInitialize = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const numAmount = parseFloat(initAmount)
      if (isNaN(numAmount) || numAmount < 0) {
        toast.error(t.toasts.invalidAmount)
        return
      }
      const result = await initializeCashBalance(warehouseId, {
        initialBalance: numAmount,
        notes: initNotes || undefined,
      })
      if (result.success) {
        toast.success(
          data.cashBalance ? t.toasts.updateSuccess : t.toasts.initializeSuccess
        )
        setIsInitOpen(false)
        router.refresh()
      } else {
        toast.error(result.error || t.toasts.initializeError)
      }
    } catch {
      toast.error(t.toasts.genericError)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteWithdrawal = async () => {
    if (!withdrawalToDelete) return
    setDeletingId(withdrawalToDelete.id)
    try {
      const result = await deleteWithdrawal(withdrawalToDelete.id)
      if (result.success) {
        toast.success(t.toasts.deleteSuccess)
        router.refresh()
      } else {
        toast.error(result.error || t.toasts.deleteError)
      }
    } catch {
      toast.error(t.toasts.genericError)
    } finally {
      setDeletingId(null)
      setWithdrawalToDelete(null)
    }
  }

  const handleExportCSV = () => {
    const rows = [
      [t.export.reportTitle, warehouseName || "Warehouse"],
      [t.export.generated, format(new Date(), "yyyy-MM-dd HH:mm")],
      [],
      [t.export.summary],
      [t.stats.initialBalance, data.initialBalance.toString()],
      [t.stats.totalCashSales, data.totalCashSales.toString()],
      [t.stats.totalWithdrawn, data.totalWithdrawals.toString()],
      [t.stats.cashOnHand, data.currentCash.toString()],
      [],
      [t.export.periodActivity],
      [
        t.periodSummary.sales.replace("{period}", periodLabel),
        data.todayCashSales.toString(),
      ],
      [
        t.periodSummary.withdrawals.replace("{period}", periodLabel),
        data.todayWithdrawals.toString(),
      ],
      [
        t.periodSummary.netChange.replace("{period}", periodLabel),
        data.todayNetChange.toString(),
      ],
      [],
      [t.export.withdrawalsSection],
      [t.export.date, t.export.amount, t.export.reason, t.export.by],
      ...data.withdrawals.map((w) => [
        format(new Date(w.withdrawnAt), "yyyy-MM-dd HH:mm"),
        w.amount.toString(),
        w.reason || "",
        w.withdrawnBy.firstName + " " + w.withdrawnBy.lastName,
      ]),
    ]

    const csvContent = rows.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download =
      "cash-report-" +
      (warehouseName || warehouseId) +
      "-" +
      format(new Date(), "yyyy-MM-dd") +
      ".csv"
    link.click()
    toast.success(t.toasts.exportSuccess)
  }

  const totalInflow = data.initialBalance + data.totalCashSales
  const cashPercentage =
    totalInflow > 0 ? (data.currentCash / totalInflow) * 100 : 0

  return (
    <div className="space-y-6">
      {/* Alerts Section */}
      {data.alerts.length > 0 && (
        <div className="space-y-3">
          {data.alerts.map((alert, index) => {
            const AlertIcon = getAlertIcon(alert.type)
            const alertTitle =
              alert.type === "error"
                ? t.alerts.error
                : alert.type === "warning"
                  ? t.alerts.warning
                  : t.alerts.info
            return (
              <Alert
                key={index}
                variant={alert.type === "error" ? "destructive" : "default"}
                className={cn(
                  alert.type === "warning" &&
                    "border-amber-500 bg-amber-50 dark:bg-amber-950/20",
                  alert.type === "info" &&
                    "border-blue-500 bg-blue-50 dark:bg-blue-950/20"
                )}
              >
                <AlertIcon
                  className={cn(
                    "h-4 w-4",
                    alert.type === "warning" && "text-amber-600",
                    alert.type === "info" && "text-blue-600"
                  )}
                />
                <AlertTitle>{alertTitle}</AlertTitle>
                <AlertDescription>{alert.message}</AlertDescription>
              </Alert>
            )
          })}
        </div>
      )}

      {/* Header */}
      {showHeader && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {warehouseName ? warehouseName : t.pageTitle}
            </h1>
            <p className="text-muted-foreground mt-1">{t.pageDescription}</p>
          </div>
          <div className="flex items-center gap-3">
            {data.cashBalance && (
              <Badge variant="outline" className="gap-1.5 py-1.5 px-3">
                <CalendarClock className="h-3.5 w-3.5" />
                {t.header.since.replace(
                  "{date}",
                  format(
                    new Date(data.cashBalance.initializedAt),
                    "MMM d, yyyy"
                  )
                )}
              </Badge>
            )}
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.refresh()}
              title={t.header.refresh}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  {t.header.export}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportCSV}>
                  <FileText className="h-4 w-4 mr-2" />
                  {t.header.exportAsCsv}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      )}

      {/* Period Activity Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/50 dark:to-green-900/20">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-700 dark:text-green-300">
                  {t.periodSummary.sales.replace("{period}", periodLabel)}
                </p>
                <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                  +{formatCurrency(data.todayCashSales)}
                </p>
              </div>
              <div className="p-3 rounded-full bg-green-100 dark:bg-green-900">
                <ArrowUpRight className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-orange-200 dark:border-orange-800 bg-gradient-to-br from-orange-50 to-orange-100/50 dark:from-orange-950/50 dark:to-orange-900/20">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-orange-700 dark:text-orange-300">
                  {t.periodSummary.withdrawals.replace("{period}", periodLabel)}
                </p>
                <p className="text-2xl font-bold text-orange-700 dark:text-orange-300">
                  -{formatCurrency(data.todayWithdrawals)}
                </p>
              </div>
              <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900">
                <ArrowDownRight className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            "border-2",
            data.todayNetChange >= 0
              ? "border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/50 dark:to-emerald-900/20"
              : "border-red-200 dark:border-red-800 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/20"
          )}
        >
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p
                  className={cn(
                    "text-sm font-medium",
                    data.todayNetChange >= 0
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-red-700 dark:text-red-300"
                  )}
                >
                  {t.periodSummary.netChange.replace("{period}", periodLabel)}
                </p>
                <p
                  className={cn(
                    "text-2xl font-bold",
                    data.todayNetChange >= 0
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-red-700 dark:text-red-300"
                  )}
                >
                  {data.todayNetChange >= 0 ? "+" : ""}
                  {formatCurrency(data.todayNetChange)}
                </p>
              </div>
              <div
                className={cn(
                  "p-3 rounded-full",
                  data.todayNetChange >= 0
                    ? "bg-emerald-100 dark:bg-emerald-900"
                    : "bg-red-100 dark:bg-red-900"
                )}
              >
                {data.todayNetChange >= 0 ? (
                  <TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <TrendingDown className="h-5 w-5 text-red-600 dark:text-red-400" />
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Stats Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Cash on Hand - Hero Card */}
        <Card
          className={cn(
            "sm:col-span-2 lg:col-span-1 border-2",
            data.currentCash < 0
              ? "border-red-500 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/20"
              : "border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/50 dark:to-emerald-900/20"
          )}
        >
          <CardHeader className="pb-2">
            <CardTitle
              className={cn(
                "text-sm font-medium flex items-center gap-2",
                data.currentCash < 0
                  ? "text-red-700 dark:text-red-300"
                  : "text-emerald-700 dark:text-emerald-300"
              )}
            >
              <Wallet className="h-4 w-4" />
              {t.stats.cashOnHand}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div
              className={cn(
                "text-3xl font-bold",
                data.currentCash < 0
                  ? "text-red-700 dark:text-red-300"
                  : "text-emerald-700 dark:text-emerald-300"
              )}
            >
              {formatCurrency(data.currentCash)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              {t.stats.totalCashSales}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              +{formatCurrency(data.totalCashSales)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {t.stats.transactions.replace(
                "{count}",
                data.totalSales.count.toString()
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingDown className="h-4 w-4" />
              {t.stats.totalWithdrawn}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              -{formatCurrency(data.totalWithdrawals)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {t.stats.withdrawalsCount.replace(
                "{count}",
                data.withdrawals.length.toString()
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Banknote className="h-4 w-4" />
              {t.stats.initialBalance}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(data.initialBalance)}
            </div>
            {canSetInitialBalance && (
              <Dialog open={isInitOpen} onOpenChange={setIsInitOpen}>
                <DialogTrigger asChild>
                  <Button variant="link" className="h-auto p-0 text-xs">
                    {data.cashBalance
                      ? t.stats.edit
                      : t.stats.setInitialBalance}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={handleInitialize}>
                    <DialogHeader>
                      <DialogTitle>
                        {data.cashBalance
                          ? t.dialogs.initialize.titleUpdate
                          : t.dialogs.initialize.titleCreate}
                      </DialogTitle>
                      <DialogDescription>
                        {data.cashBalance
                          ? t.dialogs.initialize.descriptionUpdate
                          : t.dialogs.initialize.descriptionCreate}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="init-amount">
                          {t.dialogs.initialize.amountLabel}
                        </Label>
                        <Input
                          id="init-amount"
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={t.dialogs.initialize.amountPlaceholder}
                          value={initAmount}
                          onChange={(e) => setInitAmount(e.target.value)}
                          required
                          className="text-lg"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="init-notes">
                          {t.dialogs.initialize.notesLabel}
                        </Label>
                        <Textarea
                          id="init-notes"
                          placeholder={t.dialogs.initialize.notesPlaceholder}
                          value={initNotes}
                          onChange={(e) => setInitNotes(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsInitOpen(false)}
                      >
                        {t.dialogs.initialize.cancel}
                      </Button>
                      <Button type="submit" disabled={isLoading}>
                        {isLoading && (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {data.cashBalance
                          ? t.dialogs.initialize.submitUpdate
                          : t.dialogs.initialize.submitCreate}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left Column - Cash Flow + Withdrawals */}
        <div className="lg:col-span-2 space-y-6">
          {/* Cash Flow Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t.cashFlow.title}</CardTitle>
              <CardDescription>{t.cashFlow.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-slate-100 dark:bg-slate-800">
                      <Banknote className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                    </div>
                    <span className="font-medium">
                      {t.cashFlow.initialBalance}
                    </span>
                  </div>
                  <span className="font-semibold">
                    {formatCurrency(data.initialBalance)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 dark:bg-green-950/30">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-green-100 dark:bg-green-900">
                      <Plus className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <span className="font-medium">
                        {t.cashFlow.cashSalesNet}
                      </span>
                      {data.totalCashRefunds > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {t.cashFlow.returnsExcluded.replace(
                            "{amount}",
                            formatCurrency(data.totalCashRefunds)
                          )}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="font-semibold text-green-600 dark:text-green-400">
                    +{formatCurrency(data.totalCashSales)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-orange-50 dark:bg-orange-950/30">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900">
                      <ArrowDownFromLine className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    </div>
                    <span className="font-medium">
                      {t.cashFlow.withdrawals}
                    </span>
                  </div>
                  <span className="font-semibold text-orange-600 dark:text-orange-400">
                    -{formatCurrency(data.totalWithdrawals)}
                  </span>
                </div>

                <Separator />

                <div
                  className={cn(
                    "flex items-center justify-between p-4 rounded-lg border",
                    data.currentCash < 0
                      ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800"
                      : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "p-2 rounded-full",
                        data.currentCash < 0
                          ? "bg-red-100 dark:bg-red-900"
                          : "bg-emerald-100 dark:bg-emerald-900"
                      )}
                    >
                      <Wallet
                        className={cn(
                          "h-5 w-5",
                          data.currentCash < 0
                            ? "text-red-600 dark:text-red-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        )}
                      />
                    </div>
                    <span className="font-semibold text-lg">
                      {t.stats.cashOnHand}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "font-bold text-2xl",
                      data.currentCash < 0
                        ? "text-red-600 dark:text-red-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    )}
                  >
                    {formatCurrency(data.currentCash)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {t.cashFlow.cashRetention}
                  </span>
                  <span className="font-medium">
                    {Math.max(0, cashPercentage).toFixed(0)}%
                  </span>
                </div>
                <Progress
                  value={Math.min(Math.max(0, cashPercentage), 100)}
                  className="h-2"
                />
              </div>
            </CardContent>
          </Card>

          {/* Withdrawals */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">{t.withdrawals.title}</CardTitle>
                <CardDescription>{t.withdrawals.description}</CardDescription>
              </div>
              {canWithdraw && (
                <Dialog open={isWithdrawOpen} onOpenChange={setIsWithdrawOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <ArrowDownFromLine className="h-4 w-4 mr-2" />
                      {t.withdrawals.withdrawButton}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <form onSubmit={handleWithdraw}>
                      <DialogHeader>
                        <DialogTitle>{t.dialogs.withdraw.title}</DialogTitle>
                        <DialogDescription>
                          {t.dialogs.withdraw.description.replace(
                            "{amount}",
                            formatCurrency(data.currentCash)
                          )}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                          <Label htmlFor="withdraw-amount">
                            {t.dialogs.withdraw.amountLabel}
                          </Label>
                          <Input
                            id="withdraw-amount"
                            type="number"
                            step="0.01"
                            min="0.01"
                            max={data.currentCash}
                            placeholder={t.dialogs.withdraw.amountPlaceholder}
                            value={withdrawAmount}
                            onChange={(e) => setWithdrawAmount(e.target.value)}
                            required
                            className="text-lg"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="withdraw-reason">
                            {t.dialogs.withdraw.reasonLabel}
                          </Label>
                          <Textarea
                            id="withdraw-reason"
                            placeholder={t.dialogs.withdraw.reasonPlaceholder}
                            value={withdrawReason}
                            onChange={(e) => setWithdrawReason(e.target.value)}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setIsWithdrawOpen(false)}
                        >
                          {t.dialogs.withdraw.cancel}
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                          {isLoading && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          )}
                          {t.dialogs.withdraw.submit}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </CardHeader>
            <CardContent>
              {data.withdrawals.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ArrowDownFromLine className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>{t.withdrawals.noWithdrawals}</p>
                </div>
              ) : (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {data.withdrawals.map((withdrawal) => (
                      <div
                        key={withdrawal.id}
                        className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900/50">
                            <ArrowDownFromLine className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                          </div>
                          <div>
                            <p className="font-semibold text-orange-600 dark:text-orange-400">
                              -{formatCurrency(withdrawal.amount)}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>
                                {format(
                                  new Date(withdrawal.withdrawnAt),
                                  "MMM d, yyyy HH:mm"
                                )}
                              </span>
                              <span>
                                {t.withdrawals.by}{" "}
                                {withdrawal.withdrawnBy.firstName}{" "}
                                {withdrawal.withdrawnBy.lastName}
                              </span>
                            </div>
                            {withdrawal.reason && (
                              <p className="text-xs text-muted-foreground mt-1 italic">
                                {withdrawal.reason}
                              </p>
                            )}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              disabled={deletingId === withdrawal.id}
                            >
                              {deletingId === withdrawal.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <MoreHorizontal className="h-4 w-4" />
                              )}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setWithdrawalToDelete(withdrawal)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t.withdrawals.delete}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Withdrawal Quick Stats */}
        <div className="space-y-6">
          {/* Withdrawal Statistics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ArrowDownFromLine className="h-5 w-5" />
                {t.withdrawalStats.title}
              </CardTitle>
              <CardDescription>{t.withdrawalStats.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-orange-50 dark:bg-orange-950/30">
                  <div className="flex items-center gap-2">
                    <ArrowDownFromLine className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    <span className="text-sm">
                      {t.withdrawalStats.totalWithdrawn}
                    </span>
                  </div>
                  <span className="font-semibold text-orange-600">
                    {formatCurrency(data.totalWithdrawals)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">
                      {t.withdrawalStats.periodWithdrawals}
                    </span>
                  </div>
                  <span className="font-semibold">
                    {formatCurrency(data.todayWithdrawals)}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">
                      {t.withdrawalStats.totalRecords}
                    </span>
                  </div>
                  <span className="font-semibold">
                    {data.withdrawals.length}
                  </span>
                </div>
              </div>

              <Separator />

              <div className="text-center p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
                <p className="text-xs text-muted-foreground mb-1">
                  {t.withdrawalStats.cashRetentionRate}
                </p>
                <p className="text-2xl font-bold text-emerald-600">
                  {Math.max(0, cashPercentage).toFixed(0)}%
                </p>
                <Progress
                  value={Math.min(Math.max(0, cashPercentage), 100)}
                  className="h-2 mt-2"
                />
              </div>
            </CardContent>
          </Card>

          {/* Quick Info Card */}
          <Card className="bg-muted/30">
            <CardContent className="pt-4">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-500 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-medium">{t.infoCard.title}</p>
                  <p className="text-muted-foreground">
                    {t.infoCard.description.replace(
                      "{salesReports}",
                      t.infoCard.salesReports
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!withdrawalToDelete}
        onOpenChange={(open) => !open && setWithdrawalToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t.dialogs.deleteWithdrawal.title}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t.dialogs.deleteWithdrawal.description.replace(
                "{amount}",
                withdrawalToDelete
                  ? formatCurrency(withdrawalToDelete.amount)
                  : ""
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t.dialogs.deleteWithdrawal.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteWithdrawal}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingId ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              {t.dialogs.deleteWithdrawal.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
