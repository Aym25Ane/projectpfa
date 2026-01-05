"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  Building2,
  Download,
  FileText,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react"
import { format } from "date-fns"
import { toast } from "sonner"

import type { AllWarehousesCashData, CashDashboardData, DateRangePreset } from "../_lib/types"

import { cn, formatCurrency } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CashManagementDashboard } from "./cash-management-dashboard"

interface Warehouse {
  id: number
  name: string
  city: string
}

interface AdminCashManagementProps {
  warehouses: Warehouse[]
  initialData?: CashDashboardData
  initialWarehouseId?: number
  allWarehousesData?: AllWarehousesCashData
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

export function AdminCashManagement({
  warehouses,
  initialData,
  initialWarehouseId,
  allWarehousesData,
}: AdminCashManagementProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(
    initialWarehouseId || null
  )
  const [data, setData] = useState<CashDashboardData | null>(
    initialData || null
  )
  const [isLoading, setIsLoading] = useState(false)
  const [overviewData, setOverviewData] = useState<AllWarehousesCashData | null>(allWarehousesData || null)
  const [showOverview, setShowOverview] = useState(!initialWarehouseId)

  const currentPeriod = (searchParams.get("period") || "allTime") as DateRangePreset
  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)

  // Fetch overview data on mount if not provided
  useEffect(() => {
    if (!overviewData && showOverview) {
      fetchOverviewData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchOverviewData = async () => {
    try {
      const response = await fetch("/api/cash-management/all-warehouses")
      if (response.ok) {
        const data = await response.json()
        setOverviewData(data)
      }
    } catch (error) {
      console.error("Failed to fetch overview data:", error)
    }
  }

  const handleWarehouseChange = async (value: string) => {
    if (value === "overview") {
      setSelectedWarehouseId(null)
      setData(null)
      setShowOverview(true)
      return
    }
    
    const warehouseId = parseInt(value)
    setSelectedWarehouseId(warehouseId)
    setShowOverview(false)
    setIsLoading(true)

    try {
      const response = await fetch(
        `/api/cash-management?warehouseId=${warehouseId}&period=${currentPeriod}`
      )
      if (response.ok) {
        const newData = await response.json()
        setData(newData)
      }
    } catch (error) {
      console.error("Failed to fetch cash data:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handlePeriodChange = async (preset: DateRangePreset) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("period", preset)
    router.push("?" + params.toString())
    
    if (selectedWarehouseId) {
      setIsLoading(true)
      try {
        const response = await fetch(
          `/api/cash-management?warehouseId=${selectedWarehouseId}&period=${preset}`
        )
        if (response.ok) {
          const newData = await response.json()
          setData(newData)
        }
      } catch (error) {
        console.error("Failed to fetch cash data:", error)
      } finally {
        setIsLoading(false)
      }
    }
  }

  const handleExportAllCSV = () => {
    if (!overviewData) return
    
    const rows = [
      ["All Warehouses Cash Report"],
      ["Generated", format(new Date(), "yyyy-MM-dd HH:mm")],
      [],
      ["Summary"],
      ["Total Cash on Hand", overviewData.totals.totalCash.toString()],
      ["Total Today Sales", overviewData.totals.totalTodaySales.toString()],
      ["Total Today Withdrawals", overviewData.totals.totalTodayWithdrawals.toString()],
      ["Total Net Change", overviewData.totals.totalNetChange.toString()],
      [],
      ["Warehouse Breakdown"],
      ["Warehouse", "City", "Cash on Hand", "Today Sales", "Today Withdrawals", "Today Net Change", "Has Alerts"],
      ...overviewData.warehouses.map((w) => [
        w.warehouseName,
        w.warehouseCity,
        w.currentCash.toString(),
        w.todaySales.toString(),
        w.todayWithdrawals.toString(),
        w.todayNetChange.toString(),
        w.alerts.length > 0 ? "Yes" : "No",
      ]),
    ]

    const csvContent = rows.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `all-warehouses-cash-report-${format(new Date(), "yyyy-MM-dd")}.csv`
    link.click()
    toast.success("Report exported")
  }

  return (
    <div className="space-y-6">
      {/* Header with Warehouse Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cash Management</h1>
          <p className="text-muted-foreground">
            Monitor cumulative cash flow and withdrawals across all warehouses
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <Select
            value={showOverview ? "overview" : selectedWarehouseId?.toString() || ""}
            onValueChange={handleWarehouseChange}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select warehouse" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="overview">
                <span className="flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  All Warehouses
                </span>
              </SelectItem>
              {warehouses.map((warehouse) => (
                <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
                  {warehouse.name} - {warehouse.city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="icon" onClick={() => {
            if (showOverview) fetchOverviewData()
            else if (selectedWarehouseId) handleWarehouseChange(selectedWarehouseId.toString())
          }} title="Refresh data">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Period Filter (only for individual warehouse) */}
      {!showOverview && selectedWarehouseId && (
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

      {/* Content */}
      {showOverview ? (
        <div className="space-y-6">
          {/* Overview Summary Cards */}
          {overviewData ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">All Warehouses Overview</h2>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Download className="h-4 w-4 mr-2" />
                      Export All
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={handleExportAllCSV}>
                      <FileText className="h-4 w-4 mr-2" />
                      Export as CSV
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/50 dark:to-emerald-900/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                      <Wallet className="h-4 w-4" />
                      Total Cash on Hand
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={cn(
                      "text-2xl font-bold",
                      overviewData.totals.totalCash < 0 ? "text-red-600" : "text-emerald-700 dark:text-emerald-300"
                    )}>
                      {formatCurrency(overviewData.totals.totalCash)}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Across {overviewData.warehouses.length} warehouses
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      Today Sales
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                      +{formatCurrency(overviewData.totals.totalTodaySales)}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <TrendingDown className="h-4 w-4" />
                      Today Withdrawn
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                      -{formatCurrency(overviewData.totals.totalTodayWithdrawals)}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Warehouses with Alerts
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className={cn(
                      "text-2xl font-bold",
                      overviewData.totals.warehousesWithAlerts > 0 ? "text-amber-600" : "text-green-600"
                    )}>
                      {overviewData.totals.warehousesWithAlerts}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {overviewData.totals.warehousesWithAlerts === 0 ? "All clear" : "Need attention"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Warehouses Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Warehouse Comparison</CardTitle>
                  <CardDescription>Cash status across all warehouses</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Warehouse</TableHead>
                        <TableHead>City</TableHead>
                        <TableHead className="text-right">Today Sales</TableHead>
                        <TableHead className="text-right">Today Withdrawn</TableHead>
                        <TableHead className="text-right">Cash on Hand</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overviewData.warehouses.map((warehouse) => (
                        <TableRow
                          key={warehouse.warehouseId}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => handleWarehouseChange(warehouse.warehouseId.toString())}
                        >
                          <TableCell className="font-medium">{warehouse.warehouseName}</TableCell>
                          <TableCell className="text-muted-foreground">{warehouse.warehouseCity}</TableCell>
                          <TableCell className="text-right text-green-600">+{formatCurrency(warehouse.todaySales)}</TableCell>
                          <TableCell className="text-right text-orange-600">-{formatCurrency(warehouse.todayWithdrawals)}</TableCell>
                          <TableCell className={cn(
                            "text-right font-semibold",
                            warehouse.currentCash < 0 ? "text-red-600" : "text-emerald-600"
                          )}>
                            {formatCurrency(warehouse.currentCash)}
                          </TableCell>
                          <TableCell className="text-center">
                            {warehouse.alerts.length > 0 ? (
                              <Badge variant="destructive" className="gap-1">
                                <AlertTriangle className="h-3 w-3" />
                                Alert
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-green-600 border-green-600">
                                OK
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <div className="animate-pulse text-muted-foreground">
                  Loading overview data...
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : !selectedWarehouseId ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">Select a Warehouse</h3>
            <p className="text-sm text-muted-foreground text-center mt-1">
              Choose a warehouse from the dropdown above to view its cash
              management data
            </p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <div className="animate-pulse text-muted-foreground">
              Loading cash data...
            </div>
          </CardContent>
        </Card>
      ) : data ? (
        <CashManagementDashboard
          warehouseId={selectedWarehouseId}
          data={data}
          canWithdraw={true}
          canSetInitialBalance={true} // Admin can always set initial balance
          warehouseName={selectedWarehouse?.name}
          showHeader={false}
          currentPeriod={currentPeriod}
        />
      ) : null}
    </div>
  )
}
