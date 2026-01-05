"use client"

import { useState } from "react"
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Building2,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

import type {
  AllWarehousesCashData,
  CashDashboardData,
  CashManagementDictionary,
  WarehouseCashSummary,
} from "../_lib/types"

import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
  allWarehousesData: AllWarehousesCashData
  initialData?: CashDashboardData
  initialWarehouseId?: number
  dictionary?: CashManagementDictionary
}

// Default admin dictionary
const defaultAdminDict = {
  pageTitle: "Cash Management",
  pageDescriptionOverview: "Monitor cash flow across all warehouses",
  pageDescriptionDetail: "Viewing {warehouse} details",
  backToOverview: "← Back to Overview",
  selectWarehouse: "Select warehouse",
  overview: {
    totalCashOnHand: "Total Cash on Hand",
    acrossWarehouses: "Across {count} warehouse(s)",
    todaysCashSales: "Today's Cash Sales",
    totalCashReceived: "Total cash received today",
    todaysWithdrawals: "Today's Withdrawals",
    totalWithdrawnToday: "Total withdrawn today",
    todaysNetChange: "Today's Net Change",
    salesMinusWithdrawals: "Sales minus withdrawals",
  },
  alertsSummary: {
    warehousesNeedAttention: "{count} warehouse(s) need attention",
    reviewWarehouses: "Review the warehouses below for details",
  },
  table: {
    title: "All Warehouses",
    warehouse: "Warehouse",
    status: "Status",
    cashOnHand: "Cash on Hand",
    todaySales: "Today's Sales",
    todayWithdrawals: "Today's Withdrawals",
    netChange: "Net Change",
    actions: "Actions",
    viewDetails: "View Details",
    notInitialized: "Not Initialized",
    alerts: "Alert(s)",
    warning: "Warning",
  },
  selectPrompt: {
    title: "Select a Warehouse",
    description:
      "Choose a warehouse from the dropdown or table to view details",
  },
  loading: "Loading cash data...",
}

export function AdminCashManagement({
  warehouses,
  allWarehousesData,
  initialData,
  initialWarehouseId,
  dictionary,
}: AdminCashManagementProps) {
  // Merge admin-specific dictionary with the provided dictionary
  const adminDict = dictionary?.admin || defaultAdminDict

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(
    initialWarehouseId || null
  )
  const [data, setData] = useState<CashDashboardData | null>(
    initialData || null
  )
  const [isLoading, setIsLoading] = useState(false)
  const [view, setView] = useState<"overview" | "detail">(
    initialWarehouseId ? "detail" : "overview"
  )

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)

  const handleWarehouseChange = async (value: string) => {
    const warehouseId = parseInt(value)
    setSelectedWarehouseId(warehouseId)
    setIsLoading(true)
    setView("detail")

    try {
      const response = await fetch(
        `/api/cash-management?warehouseId=${warehouseId}`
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

  const handleViewWarehouse = async (warehouseId: number) => {
    setSelectedWarehouseId(warehouseId)
    setIsLoading(true)
    setView("detail")

    try {
      const response = await fetch(
        `/api/cash-management?warehouseId=${warehouseId}`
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

  const handleBackToOverview = () => {
    setView("overview")
    setSelectedWarehouseId(null)
    setData(null)
  }

  const getAlertBadge = (warehouse: WarehouseCashSummary) => {
    const hasError = warehouse.alerts.some((a) => a.type === "error")
    const hasWarning = warehouse.alerts.some((a) => a.type === "warning")

    if (hasError) {
      return (
        <Badge variant="destructive" className="text-xs">
          <AlertTriangle className="mr-1 h-3 w-3" />
          {warehouse.alerts.filter((a) => a.type === "error").length}{" "}
          {adminDict.table?.alerts || "Alert(s)"}
        </Badge>
      )
    }
    if (hasWarning) {
      return (
        <Badge
          variant="outline"
          className="border-amber-200 bg-amber-50 text-amber-800 text-xs"
        >
          <AlertTriangle className="mr-1 h-3 w-3" />
          {adminDict.table?.warning || "Warning"}
        </Badge>
      )
    }
    if (!warehouse.hasInitialBalance) {
      return (
        <Badge variant="secondary" className="text-xs">
          {adminDict.table?.notInitialized || "Not Initialized"}
        </Badge>
      )
    }
    return null
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {adminDict.pageTitle || "Cash Management"}
          </h1>
          <p className="text-muted-foreground">
            {view === "overview"
              ? adminDict.pageDescriptionOverview ||
                "Monitor cash flow across all warehouses"
              : (
                  adminDict.pageDescriptionDetail ||
                  "Viewing {warehouse} details"
                ).replace(
                  "{warehouse}",
                  selectedWarehouse?.name || "warehouse"
                )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {view === "detail" && (
            <Button variant="outline" onClick={handleBackToOverview}>
              {adminDict.backToOverview || "← Back to Overview"}
            </Button>
          )}
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <Select
              value={selectedWarehouseId?.toString() || ""}
              onValueChange={handleWarehouseChange}
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue
                  placeholder={adminDict.selectWarehouse || "Select warehouse"}
                />
              </SelectTrigger>
              <SelectContent>
                {warehouses.map((warehouse) => (
                  <SelectItem
                    key={warehouse.id}
                    value={warehouse.id.toString()}
                  >
                    {warehouse.name} - {warehouse.city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Overview View */}
      {view === "overview" && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Total Cash */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {adminDict.overview?.totalCashOnHand || "Total Cash on Hand"}
                </CardTitle>
                <Banknote className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div
                  className={cn(
                    "text-2xl font-bold",
                    allWarehousesData.totals.totalCash < 0 && "text-destructive"
                  )}
                >
                  {formatPrice(allWarehousesData.totals.totalCash)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {(
                    adminDict.overview?.acrossWarehouses ||
                    "Across {count} warehouse(s)"
                  ).replace(
                    "{count}",
                    allWarehousesData.warehouses.length.toString()
                  )}
                </p>
              </CardContent>
            </Card>

            {/* Today's Sales */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {adminDict.overview?.todaysCashSales || "Today's Cash Sales"}
                </CardTitle>
                <ArrowUpRight className="h-4 w-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-emerald-600">
                  +{formatPrice(allWarehousesData.totals.totalTodaySales)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {adminDict.overview?.totalCashReceived ||
                    "Total cash received today"}
                </p>
              </CardContent>
            </Card>

            {/* Today's Withdrawals */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {adminDict.overview?.todaysWithdrawals ||
                    "Today's Withdrawals"}
                </CardTitle>
                <ArrowDownRight className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-amber-600">
                  -{formatPrice(allWarehousesData.totals.totalTodayWithdrawals)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {adminDict.overview?.totalWithdrawnToday ||
                    "Total withdrawn today"}
                </p>
              </CardContent>
            </Card>

            {/* Net Change */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {adminDict.overview?.todaysNetChange || "Today's Net Change"}
                </CardTitle>
                {allWarehousesData.totals.totalNetChange >= 0 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-destructive" />
                )}
              </CardHeader>
              <CardContent>
                <div
                  className={cn(
                    "text-2xl font-bold",
                    allWarehousesData.totals.totalNetChange >= 0
                      ? "text-emerald-600"
                      : "text-destructive"
                  )}
                >
                  {allWarehousesData.totals.totalNetChange >= 0 ? "+" : ""}
                  {formatPrice(allWarehousesData.totals.totalNetChange)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {adminDict.overview?.salesMinusWithdrawals ||
                    "Sales minus withdrawals"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Alerts Summary */}
          {allWarehousesData.totals.warehousesWithAlerts > 0 && (
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="flex items-center gap-3 py-4">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <div>
                  <p className="font-medium text-amber-800">
                    {(
                      adminDict.alertsSummary?.warehousesNeedAttention ||
                      "{count} warehouse(s) need attention"
                    ).replace(
                      "{count}",
                      allWarehousesData.totals.warehousesWithAlerts.toString()
                    )}
                  </p>
                  <p className="text-sm text-amber-700">
                    {adminDict.alertsSummary?.reviewWarehouses ||
                      "Review the warehouses below for details"}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Warehouses Table */}
          <Card>
            <CardHeader>
              <CardTitle>
                {adminDict.table?.title || "All Warehouses"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>
                      {adminDict.table?.warehouse || "Warehouse"}
                    </TableHead>
                    <TableHead>{adminDict.table?.status || "Status"}</TableHead>
                    <TableHead className="text-right">
                      {adminDict.table?.cashOnHand || "Cash on Hand"}
                    </TableHead>
                    <TableHead className="text-right">
                      {adminDict.table?.todaySales || "Today Sales"}
                    </TableHead>
                    <TableHead className="text-right">
                      {adminDict.table?.todayWithdrawals || "Today Withdrawals"}
                    </TableHead>
                    <TableHead className="text-right">
                      {adminDict.table?.netChange || "Net Change"}
                    </TableHead>
                    <TableHead className="text-right">
                      {adminDict.table?.actions || "Actions"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allWarehousesData.warehouses.map((warehouse) => (
                    <TableRow
                      key={warehouse.warehouseId}
                      className={cn(
                        warehouse.alerts.some((a) => a.type === "error") &&
                          "bg-destructive/5"
                      )}
                    >
                      <TableCell>
                        <div className="font-medium">
                          {warehouse.warehouseName}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {warehouse.warehouseCity}
                        </div>
                      </TableCell>
                      <TableCell>{getAlertBadge(warehouse)}</TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-medium",
                          warehouse.currentCash < 0 && "text-destructive"
                        )}
                      >
                        {formatPrice(warehouse.currentCash)}
                      </TableCell>
                      <TableCell className="text-right text-emerald-600">
                        +{formatPrice(warehouse.todaySales)}
                      </TableCell>
                      <TableCell className="text-right text-amber-600">
                        -{formatPrice(warehouse.todayWithdrawals)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-medium",
                          warehouse.todayNetChange >= 0
                            ? "text-emerald-600"
                            : "text-destructive"
                        )}
                      >
                        {warehouse.todayNetChange >= 0 ? "+" : ""}
                        {formatPrice(warehouse.todayNetChange)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleViewWarehouse(warehouse.warehouseId)
                          }
                        >
                          {adminDict.table?.viewDetails || "View Details"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Detail View */}
      {view === "detail" && (
        <>
          {isLoading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <div className="animate-pulse text-muted-foreground">
                  {adminDict.loading || "Loading cash data..."}
                </div>
              </CardContent>
            </Card>
          ) : data ? (
            <CashManagementDashboard
              warehouseId={selectedWarehouseId!}
              data={data}
              canWithdraw={true}
              canSetInitialBalance={true}
              warehouseName={selectedWarehouse?.name}
              showHeader={false}
              dictionary={dictionary}
            />
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">
                  {adminDict.selectPrompt?.title || "Select a Warehouse"}
                </h3>
                <p className="text-sm text-muted-foreground text-center mt-1">
                  {adminDict.selectPrompt?.description ||
                    "Choose a warehouse from the dropdown or table to view details"}
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
