"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { WarehouseForSeller } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { DynamicIcon } from "@/components/dynamic-icon"

interface WarehouseSelectorProps {
  warehouses: WarehouseForSeller[]
  selectedWarehouseId?: number
  dictionary: SellerDashboardDictionary["inventory"]["warehouseSelector"]
  locale: LocaleType
}

export function WarehouseSelector({
  warehouses,
  selectedWarehouseId,
  dictionary,
}: WarehouseSelectorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [open, setOpen] = React.useState(false)

  const selectedWarehouse = warehouses.find((w) => w.id === selectedWarehouseId)

  const handleWarehouseChange = (warehouseId: number) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("warehouseId", warehouseId.toString())
    // Reset page when changing warehouse
    params.delete("page")
    router.push(`${pathname}?${params.toString()}`)
    setOpen(false)
  }

  if (warehouses.length === 0) {
    return (
      <div className="flex items-center justify-center p-6 border border-dashed rounded-lg">
        <div className="text-center">
          <DynamicIcon
            name="Package"
            className="h-8 w-8 text-muted-foreground mx-auto mb-2"
          />
          <p className="text-sm text-muted-foreground">
            {dictionary.noWarehousesAvailable}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <DynamicIcon name="Warehouse" className="h-4 w-4" />
      </div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="justify-between h-9 min-w-[200px] max-w-[300px] bg-transparent"
          >
            {selectedWarehouse ? (
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate">{selectedWarehouse.name}</span>
                <Badge variant="secondary" className="text-xs shrink-0">
                  {selectedWarehouse.stats.totalProducts}
                </Badge>
              </div>
            ) : (
              dictionary.placeholder
            )}
            <DynamicIcon
              name="ChevronsUpDown"
              className="ml-2 h-4 w-4 shrink-0 opacity-50"
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <Command>
            <CommandInput
              placeholder={dictionary.searchPlaceholder}
              className="h-9"
            />
            <CommandList>
              <CommandEmpty>{dictionary.noWarehouse}</CommandEmpty>
              <CommandGroup>
                {warehouses.map((warehouse) => (
                  <CommandItem
                    key={warehouse.id}
                    value={`${warehouse.name} ${warehouse.city} ${warehouse.managerName}`}
                    onSelect={() => handleWarehouseChange(warehouse.id)}
                    className="flex items-center justify-between py-2"
                  >
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <DynamicIcon
                          name="Check"
                          className={cn(
                            "h-4 w-4",
                            selectedWarehouseId === warehouse.id
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        <span className="font-medium truncate">
                          {warehouse.name}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground ml-6 truncate">
                        {warehouse.city} • {warehouse.managerName}
                      </span>
                    </div>
                    <div className="flex flex-col items-end gap-1 ml-3 shrink-0">
                      <Badge variant="secondary" className="text-xs">
                        {dictionary.productsCount.replace(
                          "{count}",
                          warehouse.stats.totalProducts.toString()
                        )}
                      </Badge>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Badge variant="outline" className="text-xs">
        {dictionary.availableCount.replace(
          "{count}",
          warehouses.length.toString()
        )}
      </Badge>
    </div>
  )
}
