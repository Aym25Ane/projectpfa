"use client"

import * as React from "react"

import type { ProductStockProps } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { DynamicIcon } from "@/components/dynamic-icon"

export function ProductStock({ product, warehouseId }: ProductStockProps) {
  // Aggregate stock information across all variants
  const stockSummary = React.useMemo(() => {
    let totalQuantity = 0
    let totalReserved = 0
    let totalAvailable = 0
    const warehouseBreakdown: Record<
      number,
      {
        name?: string
        city?: string
        quantity: number
        reserved: number
        available: number
      }
    > = {}

    product.variants.forEach((variant) => {
      variant.stocks.forEach((stock) => {
        // If warehouseId is specified, only include that warehouse
        if (warehouseId && stock.warehouseId !== warehouseId) {
          return
        }

        totalQuantity += stock.quantity
        totalReserved += stock.reservedQuantity
        totalAvailable += stock.availableQuantity

        // Build warehouse breakdown
        if (!warehouseBreakdown[stock.warehouseId]) {
          warehouseBreakdown[stock.warehouseId] = {
            name: stock.warehouse?.name,
            city: stock.warehouse?.city,
            quantity: 0,
            reserved: 0,
            available: 0,
          }
        }

        warehouseBreakdown[stock.warehouseId].quantity += stock.quantity
        warehouseBreakdown[stock.warehouseId].reserved += stock.reservedQuantity
        warehouseBreakdown[stock.warehouseId].available +=
          stock.availableQuantity
      })
    })

    return {
      totalQuantity,
      totalReserved,
      totalAvailable,
      warehouseBreakdown: Object.entries(warehouseBreakdown)
        .map(([id, data]) => ({
          id: parseInt(id),
          ...data,
        }))
        .sort((a, b) => b.available - a.available), // Sort by available stock desc
    }
  }, [product.variants, warehouseId])

  const availabilityPercentage =
    stockSummary.totalQuantity > 0
      ? (stockSummary.totalAvailable / stockSummary.totalQuantity) * 100
      : 0

  const getStockLevelInfo = (available: number) => {
    if (available === 0) {
      return {
        label: "Out of Stock",
        color: "text-red-600",
        bgColor: "bg-red-100",
        borderColor: "border-red-200",
      }
    } else if (available <= 5) {
      return {
        label: "Low Stock",
        color: "text-orange-600",
        bgColor: "bg-orange-100",
        borderColor: "border-orange-200",
      }
    } else if (available <= 20) {
      return {
        label: "In Stock",
        color: "text-blue-600",
        bgColor: "bg-blue-100",
        borderColor: "border-blue-200",
      }
    } else {
      return {
        label: "High Stock",
        color: "text-green-600",
        bgColor: "bg-green-100",
        borderColor: "border-green-200",
      }
    }
  }

  const stockLevelInfo = getStockLevelInfo(stockSummary.totalAvailable)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <DynamicIcon name="Package" className="h-4 w-4" />
          Stock Information
          {warehouseId && (
            <Badge variant="outline" className="text-xs">
              Selected Warehouse Only
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stock level overview */}
        <div
          className={cn(
            "rounded-lg p-4 border",
            stockLevelInfo.bgColor,
            stockLevelInfo.borderColor
          )}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <DynamicIcon
                name="Info"
                className={cn("h-4 w-4", stockLevelInfo.color)}
              />
              <span className={cn("font-medium", stockLevelInfo.color)}>
                {stockLevelInfo.label}
              </span>
            </div>
            <Badge variant="outline" className="text-xs">
              {stockSummary.totalAvailable} / {stockSummary.totalQuantity}
            </Badge>
          </div>

          {/* Stock progress bar */}
          <div className="space-y-2">
            <Progress value={availabilityPercentage} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{availabilityPercentage.toFixed(1)}% available</span>
              <span>{stockSummary.totalReserved} reserved</span>
            </div>
          </div>
        </div>

        {/* Stock breakdown */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="space-y-1">
            <div className="text-2xl font-bold text-primary">
              {stockSummary.totalQuantity}
            </div>
            <div className="text-xs text-muted-foreground">Total Stock</div>
          </div>

          <div className="space-y-1">
            <div className={cn("text-2xl font-bold", stockLevelInfo.color)}>
              {stockSummary.totalAvailable}
            </div>
            <div className="text-xs text-muted-foreground">Available</div>
          </div>

          <div className="space-y-1">
            <div className="text-2xl font-bold text-orange-600">
              {stockSummary.totalReserved}
            </div>
            <div className="text-xs text-muted-foreground">Reserved</div>
          </div>
        </div>

        {/* Warehouse breakdown - only show if not filtering by warehouse */}
        {!warehouseId && stockSummary.warehouseBreakdown.length > 1 && (
          <div className="space-y-3 pt-2 border-t">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <DynamicIcon name="Building" className="h-4 w-4" />
              Stock by Warehouse
            </h4>

            <div className="space-y-2">
              {stockSummary.warehouseBreakdown.map((warehouse) => (
                <div
                  key={warehouse.id}
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">
                      {warehouse.name || `Warehouse ${warehouse.id}`}
                    </div>
                    {warehouse.city && (
                      <div className="text-xs text-muted-foreground">
                        {warehouse.city}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-xs">
                    <div className="text-center">
                      <div className="font-medium">{warehouse.available}</div>
                      <div className="text-muted-foreground">available</div>
                    </div>
                    <div className="text-center">
                      <div className="font-medium text-muted-foreground">
                        {warehouse.quantity}
                      </div>
                      <div className="text-muted-foreground">total</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Helpful tips for sellers */}
        {stockSummary.totalAvailable <= 5 &&
          stockSummary.totalAvailable > 0 && (
            <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex gap-2">
                <DynamicIcon
                  name="Triangle"
                  className="h-4 w-4 text-orange-600 shrink-0 mt-0.5"
                />
                <div className="text-sm">
                  <div className="font-medium text-orange-800">
                    Low Stock Alert
                  </div>
                  <div className="text-orange-700 text-xs mt-1">
                    This product is running low. Consider reaching out to your
                    admin for restocking.
                  </div>
                </div>
              </div>
            </div>
          )}

        {stockSummary.totalAvailable === 0 && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex gap-2">
              <DynamicIcon
                name="X"
                className="h-4 w-4 text-red-600 shrink-0 mt-0.5"
              />
              <div className="text-sm">
                <div className="font-medium text-red-800">Out of Stock</div>
                <div className="text-red-700 text-xs mt-1">
                  This product is currently unavailable. Contact your admin for
                  restock information.
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
