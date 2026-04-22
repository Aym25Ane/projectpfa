"use client"

import * as React from "react"
import { Building2, Package } from "lucide-react"

import type { StockSource } from "../types"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface SourceSelectorProps {
  availableSources: StockSource[]
  selectedSourceType?: "MAIN_STOCK" | "WAREHOUSE"
  selectedSourceWarehouseId?: number
  onSelect: (
    sourceType: "MAIN_STOCK" | "WAREHOUSE",
    sourceWarehouseId?: number
  ) => void
}

export function SourceSelector({
  availableSources,
  selectedSourceType,
  selectedSourceWarehouseId,
  onSelect,
}: SourceSelectorProps) {
  const getSelectedValue = () => {
    if (selectedSourceType === "MAIN_STOCK") {
      return "main-stock"
    } else if (
      selectedSourceType === "WAREHOUSE" &&
      selectedSourceWarehouseId
    ) {
      return `warehouse-${selectedSourceWarehouseId}`
    }
    return ""
  }

  const handleValueChange = (value: string) => {
    if (value === "main-stock") {
      onSelect("MAIN_STOCK")
    } else if (value.startsWith("warehouse-")) {
      const warehouseId = parseInt(value.replace("warehouse-", ""))
      onSelect("WAREHOUSE", warehouseId)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          1. Select Stock Source
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Choose where to request stock from
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <Label htmlFor="source-select">Stock Source</Label>
          <Select value={getSelectedValue()} onValueChange={handleValueChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a stock source" />
            </SelectTrigger>
            <SelectContent>
              {availableSources.map((source) => {
                const value =
                  source.type === "MAIN_STOCK"
                    ? "main-stock"
                    : `warehouse-${source.id}`

                const Icon = source.type === "MAIN_STOCK" ? Package : Building2

                return (
                  <SelectItem
                    key={value}
                    value={value}
                    disabled={!source.isAvailable}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      <span>{source.name}</span>
                      <span className="text-muted-foreground">
                        ({source.totalProducts} products)
                      </span>
                      {!source.isAvailable && (
                        <span className="text-destructive text-xs">
                          - No stock
                        </span>
                      )}
                    </div>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  )
}
