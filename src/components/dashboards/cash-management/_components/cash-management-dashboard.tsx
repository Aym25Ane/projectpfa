"use client"

import { useState } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowDownFromLine,
  ArrowUpRight,
  ArrowDownRight,
  Banknote,
  Building2,
  CalendarClock,
  Clock,
  CreditCard,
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
  Undo2,
  Wallet,
  XCircle,
} from "lucide-react"

import type { CashAlert, CashDashboardData, CashWithdrawal, DateRangePreset } from "../_lib/types"

import { cn, formatCurrency } from "@/lib/utils"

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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
  currentPeriod?: DateRangePreset
}

const datePresets: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7days", label: "Last 7 Days" },
  { value: "last30days", label: "Last 30 Days" },
  { value: "thisMonth", label: "This Month" },
  { value: "lastMonth", label: "Last Month" },
  { value: "allTime", label: "All Time" },
]

const paymentMethodConfig: Record<
  string,
  { label: string; icon: typeof Banknote; color: string; bgColor: string }
> = {
  CASH: {
    label: "Cash",
    icon: Banknote,
    color: "text-emerald-600",
    bgColor: "bg-emerald-100 dark:bg-emerald-900/30",
  },
  CARD: {
    label: "Card",
    icon: CreditCard,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
  },
  BANK_TRANSFER: {
    label: "Bank Transfer",
    icon: Building2,
    color: "text-violet-600",
    bgColor: "bg-violet-100 dark:bg-violet-900/30",
  },
  LOAN: {
    label: "Loan",
    icon: Clock,
    color: "text-amber-600",
    bgColor: "bg-amber-100 dark:bg-amber-900/30",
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
  currentPeriod = "allTime",
}: CashManagementDashboardProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  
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
  const [withdrawalToDelete, setWithdrawalToDelete] = useState<CashWithdrawal | null>(null)

  const handlePeriodChange = (preset: DateRangePreset) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("period", preset)
    router.push(pathname + "?" + params.toString())
  }

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const numAmount = parseFloat(withdrawAmount)
      if (isNaN(numAmount) || numAmount <= 0) {
        toast.error("Please enter a valid amount")
        return
      }
      if (numAmount > data.currentCash) {
        toast.error("Withdrawal amount exceeds available cash")
        return
      }
      const result = await recordWithdrawal(warehouseId, {
        amount: numAmount,
        reason: withdrawReason || undefined,
      })
      if (result.success) {
        toast.success("Withdrawal recorded successfully")
        setIsWithdrawOpen(false)
        setWithdrawAmount("")
        setWithdrawReason("")
        router.refresh()
      } else {
        toast.error(result.error || "Failed to record withdrawal")
      }
    } catch {
      toast.error("An error occurred")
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
        toast.error("Please enter a valid amount")
        return
      }
      const result = await initializeCashBalance(warehouseId, {
        initialBalance: numAmount,
        notes: initNotes || undefined,
      })
      if (result.success) {
        toast.success(data.cashBalance ? "Initial balance updated" : "Cash tracking initialized")
        setIsInitOpen(false)
        router.refresh()
      } else {
        toast.error(result.error || "Failed to save")
      }
    } catch {
      toast.error("An error occurred")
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
        toast.success("Withdrawal deleted successfully")
        router.refresh()
      } else {
        toast.error(result.error || "Failed to delete withdrawal")
      }
    } catch {
      toast.error("An error occurred")
    } finally {
      setDeletingId(null)
      setWithdrawalToDelete(null)
    }
  }

  const handleExportCSV = () => {
    const rows = [
      ["Cash Management Report", warehouseName || "Warehouse"],
      ["Generated", format(new Date(), "yyyy-MM-dd HH:mm")],
      [],
      ["Summary"],
      ["Initial Balance", data.initialBalance.toString()],
      ["Total Cash Sales", data.totalCashSales.toString()],
      ["Total Withdrawals", data.totalWithdrawals.toString()],
      ["Cash on Hand", data.currentCash.toString()],
      [],
      ["Today Activity"],
      ["Today Sales", data.todayCashSales.toString()],
      ["Today Withdrawals", data.todayWithdrawals.toString()],
      ["Today Net Change", data.todayNetChange.toString()],
      [],
      ["Withdrawals"],
      ["Date", "Amount", "Reason", "By"],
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
    link.download = "cash-report-" + (warehouseName || warehouseId) + "-" + format(new Date(), "yyyy-MM-dd") + ".csv"
    link.click()
    toast.success("Report exported")
  }

  const totalInflow = data.initialBalance + data.totalCashSales
  const cashPercentage = totalInflow > 0 ? (data.currentCash / totalInflow) * 100 : 0

  const sortedPaymentMethods = [...data.salesByPaymentMethod].sort((a, b) => {
    if (a.paymentMethod === "CASH") return -1
    if (b.paymentMethod === "CASH") return 1
    return b.total - a.total
  })

  return (
    <div className="space-y-6">
      {data.alerts.length > 0 && (
        <div className="space-y-3">
          {data.alerts.map((alert, index) => {
            const AlertIcon = getAlertIcon(alert.type)
            return (
              <Alert
                key={index}
                variant={alert.type === "error" ? "destructive" : "default"}
                className={cn(
                  alert.type === "warning" && "border-amber-500 bg-amber-50 dark:bg-amber-950/20",
                  alert.type === "info" && "border-blue-500 bg-blue-50 dark:bg-blue-950/20"
                )}
              >
                <AlertIcon className={cn(
                  "h-4 w-4",
                  alert.type === "warning" && "text-amber-600",
                  alert.type === "info" && "text-blue-600"
                )} />
                <AlertTitle className="capitalize">{alert.type}</AlertTitle>
                <AlertDescription>{alert.message}</AlertDescription>
              </Alert>
            )
          })}
        </div>
      )}

      {showHeader && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {warehouseName ? warehouseName : "Cash Management"}
            </h1>
            <p className="text-muted-foreground mt-1">
              Track and manage your warehouse cash flow
            </p>
          </div>
          <div className="flex items-center gap-3">
            {data.cashBalance && (
              <Badge variant="outline" className="gap-1.5 py-1.5 px-3">
                <CalendarClock className="h-3.5 w-3.5" />
                Since {format(new Date(data.cashBalance.initializedAt), "MMM d, yyyy")}
              </Badge>
            )}
            <Button variant="outline" size="icon" onClick={() => router.refresh()} title="Refresh data">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Export
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleExportCSV}>
                  <FileText className="h-4 w-4 mr-2" />
                  Export as CSV
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      )}

      {showHeader && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground mr-2">Period:</span>
              {datePresets.map((preset) => (
                <Button
                  key={preset.value}
                  variant={currentPeriod === preset.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => handlePeriodChange(preset.value)}
                  className={cn("text-xs", currentPeriod === preset.value && "pointer-events-none")}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-green-200 dark:border-green-800 bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/50 dark:to-green-900/20">
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-700 dark:text-green-300">Today Sales</p>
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
                <p className="text-sm font-medium text-orange-700 dark:text-orange-300">Today Withdrawals</p>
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

        <Card className={cn(
          "border-2",
          data.todayNetChange >= 0
            ? "border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/50 dark:to-emerald-900/20"
            : "border-red-200 dark:border-red-800 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/20"
        )}>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className={cn(
                  "text-sm font-medium",
                  data.todayNetChange >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"
                )}>Today Net Change</p>
                <p className={cn(
                  "text-2xl font-bold",
                  data.todayNetChange >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"
                )}>
                  {data.todayNetChange >= 0 ? "+" : ""}{formatCurrency(data.todayNetChange)}
                </p>
              </div>
              <div className={cn(
                "p-3 rounded-full",
                data.todayNetChange >= 0 ? "bg-emerald-100 dark:bg-emerald-900" : "bg-red-100 dark:bg-red-900"
              )}>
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className={cn(
          "sm:col-span-2 lg:col-span-1 border-2",
          data.currentCash < 0
            ? "border-red-500 bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-950/50 dark:to-red-900/20"
            : "border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/50 dark:to-emerald-900/20"
        )}>
          <CardHeader className="pb-2">
            <CardTitle className={cn(
              "text-sm font-medium flex items-center gap-2",
              data.currentCash < 0 ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"
            )}>
              <Wallet className="h-4 w-4" />
              Cash on Hand
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn(
              "text-3xl font-bold",
              data.currentCash < 0 ? "text-red-700 dark:text-red-300" : "text-emerald-700 dark:text-emerald-300"
            )}>
              {formatCurrency(data.currentCash)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Total Cash Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              +{formatCurrency(data.totalCashSales)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{data.totalSales.count} transactions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingDown className="h-4 w-4" />
              Total Withdrawn
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              -{formatCurrency(data.totalWithdrawals)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{data.withdrawals.length} withdrawals</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Banknote className="h-4 w-4" />
              Initial Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCurrency(data.initialBalance)}</div>
            {canSetInitialBalance && (
              <Dialog open={isInitOpen} onOpenChange={setIsInitOpen}>
                <DialogTrigger asChild>
                  <Button variant="link" className="h-auto p-0 text-xs">
                    {data.cashBalance ? "Edit" : "Set initial balance"}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={handleInitialize}>
                    <DialogHeader>
                      <DialogTitle>{data.cashBalance ? "Update Initial Balance" : "Initialize Cash Tracking"}</DialogTitle>
                      <DialogDescription>
                        {data.cashBalance ? "Update the starting cash amount." : "Set the starting cash amount."}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="init-amount">Initial Balance (DH)</Label>
                        <Input id="init-amount" type="number" step="0.01" min="0" placeholder="0.00" value={initAmount} onChange={(e) => setInitAmount(e.target.value)} required className="text-lg" />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="init-notes">Notes (optional)</Label>
                        <Textarea id="init-notes" placeholder="Any notes..." value={initNotes} onChange={(e) => setInitNotes(e.target.value)} />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setIsInitOpen(false)}>Cancel</Button>
                      <Button type="submit" disabled={isLoading}>
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {data.cashBalance ? "Update" : "Initialize"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Cash Flow Breakdown</CardTitle>
              <CardDescription>How your cash balance is calculated</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-slate-100 dark:bg-slate-800">
                      <Banknote className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                    </div>
                    <span className="font-medium">Initial Balance</span>
                  </div>
                  <span className="font-semibold">{formatCurrency(data.initialBalance)}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 dark:bg-green-950/30">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-green-100 dark:bg-green-900">
                      <Plus className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <span className="font-medium">Cash Sales</span>
                  </div>
                  <span className="font-semibold text-green-600 dark:text-green-400">+{formatCurrency(data.totalCashSales)}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-orange-50 dark:bg-orange-950/30">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900">
                      <ArrowDownFromLine className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    </div>
                    <span className="font-medium">Withdrawals</span>
                  </div>
                  <span className="font-semibold text-orange-600 dark:text-orange-400">-{formatCurrency(data.totalWithdrawals)}</span>
                </div>

                {data.totalCashRefunds > 0 && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground px-3">
                    <Undo2 className="h-4 w-4" />
                    <span>Note: {formatCurrency(data.totalCashRefunds)} in returns (excluded from sales)</span>
                  </div>
                )}

                <Separator />

                <div className={cn(
                  "flex items-center justify-between p-4 rounded-lg border",
                  data.currentCash < 0 ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800" : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                )}>
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-full", data.currentCash < 0 ? "bg-red-100 dark:bg-red-900" : "bg-emerald-100 dark:bg-emerald-900")}>
                      <Wallet className={cn("h-5 w-5", data.currentCash < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400")} />
                    </div>
                    <span className="font-semibold text-lg">Cash on Hand</span>
                  </div>
                  <span className={cn("font-bold text-2xl", data.currentCash < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400")}>
                    {formatCurrency(data.currentCash)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Cash retention</span>
                  <span className="font-medium">{Math.max(0, cashPercentage).toFixed(0)}%</span>
                </div>
                <Progress value={Math.min(Math.max(0, cashPercentage), 100)} className="h-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Withdrawals</CardTitle>
                <CardDescription>Recent cash withdrawals</CardDescription>
              </div>
              {canWithdraw && (
                <Dialog open={isWithdrawOpen} onOpenChange={setIsWithdrawOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <ArrowDownFromLine className="h-4 w-4 mr-2" />
                      Withdraw
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <form onSubmit={handleWithdraw}>
                      <DialogHeader>
                        <DialogTitle>Withdraw Cash</DialogTitle>
                        <DialogDescription>
                          Record a cash withdrawal. Available: {formatCurrency(data.currentCash)}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                          <Label htmlFor="withdraw-amount">Amount (DH)</Label>
                          <Input id="withdraw-amount" type="number" step="0.01" min="0.01" max={data.currentCash} placeholder="0.00" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} required className="text-lg" />
                        </div>
                        <div className="grid gap-2">
                          <Label htmlFor="withdraw-reason">Reason (optional)</Label>
                          <Textarea id="withdraw-reason" placeholder="e.g., Daily collection..." value={withdrawReason} onChange={(e) => setWithdrawReason(e.target.value)} />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setIsWithdrawOpen(false)}>Cancel</Button>
                        <Button type="submit" disabled={isLoading}>
                          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Withdraw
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
                  <p>No withdrawals recorded yet</p>
                </div>
              ) : (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {data.withdrawals.map((withdrawal) => (
                      <div key={withdrawal.id} className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900/50">
                            <ArrowDownFromLine className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                          </div>
                          <div>
                            <p className="font-semibold text-orange-600 dark:text-orange-400">-{formatCurrency(withdrawal.amount)}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{format(new Date(withdrawal.withdrawnAt), "MMM d, yyyy HH:mm")}</span>
                              <span>by {withdrawal.withdrawnBy.firstName} {withdrawal.withdrawnBy.lastName}</span>
                            </div>
                            {withdrawal.reason && <p className="text-xs text-muted-foreground mt-1 italic">{withdrawal.reason}</p>}
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={deletingId === withdrawal.id}>
                              {deletingId === withdrawal.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setWithdrawalToDelete(withdrawal)}>
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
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

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Sales by Method</CardTitle>
                <Badge variant="secondary">{data.totalSales.count} sales</Badge>
              </div>
              <CardDescription>Total: {formatCurrency(data.totalSales.amount)}</CardDescription>
            </CardHeader>
            <CardContent>
              {sortedPaymentMethods.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>No sales recorded yet</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sortedPaymentMethods.map((sale) => {
                    const config = paymentMethodConfig[sale.paymentMethod] || { label: sale.paymentMethod, icon: Banknote, color: "text-gray-600", bgColor: "bg-gray-100" }
                    const Icon = config.icon
                    const percentage = data.totalSales.amount > 0 ? (sale.total / data.totalSales.amount) * 100 : 0

                    return (
                      <div key={sale.paymentMethod} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={cn("p-1.5 rounded-md", config.bgColor)}>
                              <Icon className={cn("h-4 w-4", config.color)} />
                            </div>
                            <div>
                              <span className="text-sm font-medium">{config.label}</span>
                              <span className="text-xs text-muted-foreground ml-2">({sale.count})</span>
                            </div>
                          </div>
                          <span className="font-semibold">{formatCurrency(sale.total)}</span>
                        </div>
                        <Progress value={percentage} className="h-1.5" />

                        {sale.paymentMethod === "LOAN" && (sale.paidCount || sale.unpaidCount) && (
                          <div className="ml-8 space-y-1 text-xs">
                            {sale.paidCount !== undefined && sale.paidCount > 0 && (
                              <div className="flex items-center justify-between text-green-600 dark:text-green-400">
                                <span>Paid ({sale.paidCount})</span>
                                <span>{formatCurrency(sale.paidTotal || 0)}</span>
                              </div>
                            )}
                            {sale.unpaidCount !== undefined && sale.unpaidCount > 0 && (
                              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
                                <span>Outstanding ({sale.unpaidCount})</span>
                                <span>{formatCurrency(sale.unpaidTotal || 0)}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Bank Summary
              </CardTitle>
              <CardDescription>Non-cash payments for reconciliation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-sm">Card Payments</span>
                  </div>
                  <span className="font-semibold">{formatCurrency(data.bankSummary.cardTotal)}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-violet-50 dark:bg-violet-950/30">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <span className="text-sm">Bank Transfers</span>
                  </div>
                  <span className="font-semibold">{formatCurrency(data.bankSummary.bankTransferTotal)}</span>
                </div>

                {data.bankSummary.paidLoansTotal > 0 && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 dark:bg-green-950/30">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-green-600 dark:text-green-400" />
                      <span className="text-sm">Paid Loans</span>
                    </div>
                    <span className="font-semibold">{formatCurrency(data.bankSummary.paidLoansTotal)}</span>
                  </div>
                )}
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <span className="font-medium">Total to Bank</span>
                <span className="text-xl font-bold">{formatCurrency(data.bankSummary.totalToBank + data.bankSummary.paidLoansTotal)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={!!withdrawalToDelete} onOpenChange={(open) => !open && setWithdrawalToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Withdrawal?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this withdrawal of <strong>{withdrawalToDelete && formatCurrency(withdrawalToDelete.amount)}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteWithdrawal} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deletingId ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
