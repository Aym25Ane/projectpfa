"use client"

import * as React from "react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Building2} from "lucide-react"

import type { WarehouseForOrder } from "../types"

interface WarehouseSelectorProps {
  warehouses: WarehouseForOrder[]
  selectedWarehouseId?: number
  onSelect: (warehouseId: number) => void
}

export function WarehouseSelector({
  warehouses,
  selectedWarehouseId,
  onSelect,
}: WarehouseSelectorProps) {

  return (
    <div className="space-y-2">
      <Label htmlFor="warehouse-select">Select Warehouse</Label>
      <Select
        value={selectedWarehouseId?.toString() || ""}
        onValueChange={(value) => onSelect(parseInt(value))}
      >
        <SelectTrigger className="w-60">
          <SelectValue placeholder="Choose a warehouse" />
        </SelectTrigger>
        <SelectContent>
          {warehouses.map((warehouse) => (
            <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                <span>{warehouse.name}</span>
                <span className="text-muted-foreground">({warehouse.address})</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
