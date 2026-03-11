"use client"

import { useRouter, useSearchParams } from "next/navigation"

import type { WarehouseOption } from "../_lib/queries"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface WarehouseSelectorProps {
  warehouses: WarehouseOption[]
  selectedWarehouseId?: number
  dictionary: {
    selectWarehouse: string
    allWarehouses: string
  }
}

export function WarehouseSelector({
  warehouses,
  selectedWarehouseId,
  dictionary,
}: WarehouseSelectorProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "all") {
      params.delete("warehouseId")
    } else {
      params.set("warehouseId", value)
    }
    router.push(`?${params.toString()}`)
  }

  return (
    <Select
      value={selectedWarehouseId?.toString() || "all"}
      onValueChange={handleChange}
    >
      <SelectTrigger className="w-[280px]">
        <SelectValue placeholder={dictionary.selectWarehouse} />
      </SelectTrigger>
      <SelectContent>
        {warehouses.map((warehouse) => (
          <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
            {warehouse.name}
            {warehouse.city && (
              <span className="text-muted-foreground ml-1">
                ({warehouse.city})
              </span>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
