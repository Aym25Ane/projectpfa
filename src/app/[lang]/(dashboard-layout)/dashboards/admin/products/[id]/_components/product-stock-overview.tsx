"use client"

import {
  Barcode as BarcodeIcon,
  Package,
  Palette,
  Warehouse,
} from "lucide-react"

import type { StockSummary } from "../types"

import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"

interface ProductStockOverviewProps {
  stockSummary: StockSummary
}

export function ProductStockOverview({
  stockSummary,
}: ProductStockOverviewProps) {
  const {
    totalStock,
    totalReserved,
    totalAvailable,
    variantCount,
    colorCount,
    barcodeCount,
    warehouseCount,
  } = stockSummary

  const stockUtilization =
    totalStock > 0 ? ((totalStock - totalAvailable) / totalStock) * 100 : 0
  const availabilityPercentage =
    totalStock > 0 ? (totalAvailable / totalStock) * 100 : 0

  return (
    <div className="space-y-6 p-6">
      {/* Main Warehouse Metrics */}
      <div className="space-y-4">
        <div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">Total Stock</span>
            <span className="text-2xl font-bold">{totalStock}</span>
          </div>
          <Progress value={totalStock > 0 ? 100 : 0} className="h-2" />
        </div>

        <div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">Available Stock</span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold">{totalAvailable}</span>
              <Badge
                variant={
                  availabilityPercentage > 50 ? "default" : "destructive"
                }
              >
                {availabilityPercentage.toFixed(0)}%
              </Badge>
            </div>
          </div>
          <Progress value={availabilityPercentage} className="h-2" />
        </div>

        {totalReserved > 0 && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium">Reserved Stock</span>
              <div className="flex items-center gap-2">
                <span className="text-lg font-semibold">{totalReserved}</span>
                <Badge variant="secondary">
                  {((totalReserved / totalStock) * 100).toFixed(0)}%
                </Badge>
              </div>
            </div>
            <Progress
              value={(totalReserved / totalStock) * 100}
              className="h-2"
            />
          </div>
        )}
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 border rounded-lg">
          <div className="flex items-center text-sm text-muted-foreground mb-1">
            <Package className="mr-1 h-4 w-4" />
            Variants
          </div>
          <div className="text-2xl font-bold">{variantCount}</div>
        </div>

        <div className="p-3 sm:p-4 border rounded-lg">
          <div className="flex items-center text-sm text-muted-foreground mb-1">
            <Palette className="mr-1 h-4 w-4" />
            Colors
          </div>
          <div className="text-2xl font-bold">{colorCount}</div>
        </div>

        <div className="p-3 sm:p-4 border rounded-lg">
          <div className="flex items-center text-sm text-muted-foreground mb-1">
            <BarcodeIcon className="mr-1 h-4 w-4" />
            Barcodes
          </div>
          <div className="text-2xl font-bold">{barcodeCount}</div>
        </div>

        <div className="p-3 sm:p-4 border rounded-lg">
          <div className="flex items-center text-sm text-muted-foreground mb-1">
            <Warehouse className="mr-1 h-4 w-4" />
            Warehouses
          </div>
          <div className="text-2xl font-bold">{warehouseCount}</div>
        </div>
      </div>

      {/* Stock Status Indicators */}
      <div className="space-y-2 pt-2 border-t">
        <div className="text-sm font-medium">Stock Status</div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Stock Utilization:</span>
          <Badge
            variant={
              stockUtilization > 80
                ? "destructive"
                : stockUtilization > 50
                  ? "secondary"
                  : "default"
            }
          >
            {stockUtilization.toFixed(1)}%
          </Badge>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Availability Status:</span>
          <Badge variant={totalAvailable > 0 ? "default" : "destructive"}>
            {totalAvailable > 0 ? "In Stock" : "Out of Stock"}
          </Badge>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Variant Coverage:</span>
          <Badge variant={variantCount > 0 ? "default" : "secondary"}>
            {variantCount} {variantCount === 1 ? "Variant" : "Variants"}
          </Badge>
        </div>
      </div>
    </div>
  )
}
