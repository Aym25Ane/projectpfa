"use client"

import { useState } from "react"
import { Building2 } from "lucide-react"

import type { CashDashboardData } from "../_lib/types"

import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
}

export function AdminCashManagement({
  warehouses,
  initialData,
  initialWarehouseId,
}: AdminCashManagementProps) {
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | null>(
    initialWarehouseId || null
  )
  const [data, setData] = useState<CashDashboardData | null>(
    initialData || null
  )
  const [isLoading, setIsLoading] = useState(false)

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)

  const handleWarehouseChange = async (value: string) => {
    const warehouseId = parseInt(value)
    setSelectedWarehouseId(warehouseId)
    setIsLoading(true)

    try {
      // Fetch data via API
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
            value={selectedWarehouseId?.toString() || ""}
            onValueChange={handleWarehouseChange}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Select warehouse" />
            </SelectTrigger>
            <SelectContent>
              {warehouses.map((warehouse) => (
                <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
                  {warehouse.name} - {warehouse.city}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Content */}
      {!selectedWarehouseId ? (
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
        />
      ) : null}
    </div>
  )
}
