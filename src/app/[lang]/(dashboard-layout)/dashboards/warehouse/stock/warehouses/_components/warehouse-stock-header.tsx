"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  ChevronDown,
  Package,
  PackageCheck,
  PackageX,
  Warehouse,
} from "lucide-react"

import type { WarehouseWithStats } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/warehouses/types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { StockExportButton } from "@/components/dashboards/stock-export"

interface WarehouseStockHeaderProps {
  warehouses: WarehouseWithStats[]
  selectedWarehouse: WarehouseWithStats
  userWarehouseId: number
}

export function WarehouseStockHeader({
  warehouses,
  selectedWarehouse,
  userWarehouseId,
}: WarehouseStockHeaderProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isOpen, setIsOpen] = React.useState(false)

  const { stats } = selectedWarehouse
  const canExport = selectedWarehouse.id === userWarehouseId

  const handleWarehouseChange = (warehouseId: number) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("warehouseId", warehouseId.toString())
    params.delete("page")
    router.push(`?${params.toString()}`)
    setIsOpen(false)
  }

  const getHealthBadge = () => {
    if (stats.outOfStockCount === 0 && stats.lowStockCount === 0) {
      return (
        <Badge className="bg-green-500/10 text-green-600 border-green-500/20 hover:bg-green-500/20">
          Excellent
        </Badge>
      )
    }
    if (stats.outOfStockCount === 0 && stats.lowStockCount <= 5) {
      return (
        <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20 hover:bg-yellow-500/20">
          Good
        </Badge>
      )
    }
    return (
      <Badge className="bg-red-500/10 text-red-600 border-red-500/20 hover:bg-red-500/20">
        Needs Attention
      </Badge>
    )
  }

  return (
    <Card>
      <CardContent className="p-4">
        {/* Top Section: Warehouse Selector + Export */}
        <div className="flex items-center justify-between gap-4 mb-4">
          <Collapsible
            open={isOpen}
            onOpenChange={setIsOpen}
            className="flex-1"
          >
            <CollapsibleTrigger asChild>
              <Button
                variant="outline"
                className="w-full justify-between h-auto py-3 px-4"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Warehouse className="h-5 w-5 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="font-semibold">{selectedWarehouse.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedWarehouse.city} • {selectedWarehouse.managerName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {warehouses.length > 1 && (
                    <Badge variant="secondary" className="text-xs">
                      {warehouses.length} warehouses
                    </Badge>
                  )}
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </div>
              </Button>
            </CollapsibleTrigger>

            <CollapsibleContent className="mt-2">
              <div className="border rounded-lg divide-y">
                {warehouses.map((warehouse) => (
                  <button
                    key={warehouse.id}
                    onClick={() => handleWarehouseChange(warehouse.id)}
                    className={cn(
                      "w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-left",
                      warehouse.id === selectedWarehouse.id && "bg-muted"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <Warehouse className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{warehouse.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {warehouse.city} • {warehouse.managerName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {warehouse.stats.totalProducts} products
                      </Badge>
                      {warehouse.stats.lowStockCount > 0 && (
                        <Badge
                          variant="outline"
                          className="text-xs border-yellow-500 text-yellow-600"
                        >
                          {warehouse.stats.lowStockCount} low
                        </Badge>
                      )}
                      {warehouse.stats.outOfStockCount > 0 && (
                        <Badge
                          variant="outline"
                          className="text-xs border-red-500 text-red-600"
                        >
                          {warehouse.stats.outOfStockCount} out
                        </Badge>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Export Button - only for own warehouse */}
          {canExport && (
            <StockExportButton
              warehouseId={selectedWarehouse.id}
              warehouseName={selectedWarehouse.name}
            />
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Products */}
          <StatCard
            icon={<Package className="h-4 w-4" />}
            label="Products"
            value={stats.totalProducts}
            subtext={`${stats.totalVariants} variants`}
          />

          {/* Total Stock */}
          <StatCard
            icon={<PackageCheck className="h-4 w-4" />}
            label="Total Stock"
            value={stats.totalQuantity}
            subtext="units"
            color="blue"
          />

          {/* Available */}
          <StatCard
            icon={<Package className="h-4 w-4" />}
            label="Available"
            value={stats.availableQuantity}
            subtext={`${stats.totalQuantity > 0 ? Math.round((stats.availableQuantity / stats.totalQuantity) * 100) : 0}% of total`}
            color="green"
          />

          {/* Reserved */}
          <StatCard
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Reserved"
            value={stats.reservedQuantity}
            subtext="units"
            color="orange"
          />

          {/* Low Stock */}
          <StatCard
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Low Stock"
            value={stats.lowStockCount}
            subtext="items"
            color="yellow"
          />

          {/* Out of Stock */}
          <StatCard
            icon={<PackageX className="h-4 w-4" />}
            label="Out of Stock"
            value={stats.outOfStockCount}
            subtext="items"
            color="red"
            badge={getHealthBadge()}
          />
        </div>
      </CardContent>
    </Card>
  )
}

interface StatCardProps {
  icon: React.ReactNode
  label: string
  value: number | string
  subtext: string
  color?: "blue" | "green" | "orange" | "yellow" | "red"
  badge?: React.ReactNode
}

function StatCard({
  icon,
  label,
  value,
  subtext,
  color,
  badge,
}: StatCardProps) {
  const colorClasses = {
    blue: "text-blue-600",
    green: "text-green-600",
    orange: "text-orange-600",
    yellow: "text-yellow-600",
    red: "text-red-600",
  }

  const iconColorClasses = {
    blue: "text-blue-500",
    green: "text-green-500",
    orange: "text-orange-500",
    yellow: "text-yellow-500",
    red: "text-red-500",
  }

  return (
    <div className="p-3 rounded-lg bg-muted/50 space-y-1">
      <div className="flex items-center gap-1.5">
        <span
          className={color ? iconColorClasses[color] : "text-muted-foreground"}
        >
          {icon}
        </span>
        <span className="text-xs font-medium text-muted-foreground">
          {label}
        </span>
      </div>
      <p className={cn("text-xl font-bold", color && colorClasses[color])}>
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{subtext}</span>
        {badge}
      </div>
    </div>
  )
}
