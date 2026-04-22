"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Settings2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"

import { cn } from "@/lib/utils"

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
import { useDataTableLabels } from "@/components/data-table/data-table-labels"

interface DataTableViewOptionsProps<TData> {
  table: Table<TData>
}

export function DataTableViewOptions<TData>({
  table,
}: DataTableViewOptionsProps<TData>) {
  const labels = useDataTableLabels()
  const vo = labels?.viewOptions

  const columns = React.useMemo(
    () =>
      table
        .getAllColumns()
        .filter(
          (column) =>
            typeof column.accessorFn !== "undefined" && column.getCanHide()
        ),
    [table]
  )

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          aria-label={vo?.toggleColumns ?? "Toggle columns"}
          role="combobox"
          variant="outline"
          size="sm"
          className="ml-auto h-8 shrink-0"
        >
          <Settings2 className="size-4" />
          <span className="hidden sm:inline">{vo?.view ?? "View"}</span>
          <ChevronsUpDown className="ml-auto size-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-44 p-0">
        <Command>
          <CommandInput
            placeholder={vo?.searchColumns ?? "Search columns..."}
          />
          <CommandList>
            <CommandEmpty>
              {vo?.noColumnsFound ?? "No columns found."}
            </CommandEmpty>
            <CommandGroup>
              {columns.map((column) => (
                <CommandItem
                  key={column.id}
                  onSelect={() =>
                    column.toggleVisibility(!column.getIsVisible())
                  }
                >
                  <span className="truncate">
                    {column.columnDef.meta?.label ?? column.id}
                  </span>
                  <Check
                    className={cn(
                      "ml-auto size-4 shrink-0",
                      column.getIsVisible() ? "opacity-100" : "opacity-0"
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
