"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Warehouse {
  id: number
  name: string
  city?: string | null
}

interface WarehouseSelectorProps {
  warehouses: Warehouse[]
  selectedId: number | null
  selectWarehousePlaceholder: string
  allWarehousesLabel: string
}

export function WarehouseSelector({
  warehouses,
  selectedId,
  selectWarehousePlaceholder,
  allWarehousesLabel,
}: WarehouseSelectorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleSelect = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "all") {
      params.delete("warehouseId")
    } else {
      params.set("warehouseId", value)
    }
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <Select
      value={selectedId?.toString() ?? "all"}
      onValueChange={handleSelect}
    >
      <SelectTrigger className="w-full sm:w-[220px]">
        <SelectValue placeholder={selectWarehousePlaceholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allWarehousesLabel}</SelectItem>
        {warehouses.map((warehouse) => (
          <SelectItem key={warehouse.id} value={warehouse.id.toString()}>
            {warehouse.name}
            {warehouse.city && ` (${warehouse.city})`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
