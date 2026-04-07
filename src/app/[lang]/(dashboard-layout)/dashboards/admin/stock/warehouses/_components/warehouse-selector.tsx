"use client"

import { useRouter, useSearchParams } from "next/navigation"

import type { WarehouseWithStats } from "../types"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface WarehouseSelectorProps {
  warehouses: WarehouseWithStats[]
  selectedWarehouseId?: number
}

export function WarehouseSelector({
  warehouses,
  selectedWarehouseId,
}: WarehouseSelectorProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleWarehouseChange = (warehouseId: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("warehouseId", warehouseId)
    // Reset page when changing warehouse
    params.delete("page")
    router.push(`?${params.toString()}`)
  }

  if (warehouses.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <p className="text-muted-foreground">No active warehouses found.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Select Warehouse</CardTitle>
          <Badge variant="outline" className="text-sm">
            {warehouses.length} active warehouse
            {warehouses.length !== 1 ? "s" : ""}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <Select
          value={selectedWarehouseId?.toString()}
          onValueChange={handleWarehouseChange}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Choose a warehouse to view stock..." />
          </SelectTrigger>
          <SelectContent>
            {warehouses.map((warehouse) => (
              <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
                <div className="flex items-center justify-between w-full">
                  <div className="flex flex-col items-start">
                    <span className="font-medium">{warehouse.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {warehouse.city} • {warehouse.managerName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <Badge variant="secondary" className="text-xs">
                      {warehouse.stats.totalProducts} products
                    </Badge>
                    {warehouse.stats.lowStockCount > 0 && (
                      <Badge variant="destructive" className="text-xs">
                        {warehouse.stats.lowStockCount} low
                      </Badge>
                    )}
                    {warehouse.stats.outOfStockCount > 0 && (
                      <Badge
                        variant="outline"
                        className="text-xs border-red-500 text-red-500"
                      >
                        {warehouse.stats.outOfStockCount} out
                      </Badge>
                    )}
                  </div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  )
}
