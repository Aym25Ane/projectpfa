"use client"

import * as React from "react"
import type { Row } from "@tanstack/react-table"
import type { ColumnDef } from "@tanstack/react-table"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"

import type { ExtendedColumnSort } from "@/types/data-table"

// Base stock request data type
export type BaseStockRequestTableData = {
  id: string
  requestNumber: string
  status: string
  priority: string
  sourceType: string
  createdAt: Date
  updatedAt: Date
  requestNotes?: string | null
  adminNotes?: string | null
  requester: {
    id: string
    firstName: string
    lastName: string
    email: string
  }
  sourceWarehouse?: {
    id: number
    name: string
    city: string
  } | null
  requestingWarehouse: {
    id: number
    name: string
    city: string
  }
  reviewer?: {
    id: string
    firstName: string
    lastName: string
    email: string
  } | null
  items: {
    id: number
    requestedQuantity: number
    approvedQuantity?: number | null
  }[]
}

// Generic row action type that can be extended
export interface BaseStockRequestRowAction<T = BaseStockRequestTableData> {
  row: Row<T>
  variant: string
}

// Props for the shared table component
export interface SharedStockRequestsTableProps<T = BaseStockRequestTableData> {
  data: T[]
  pageCount: number
  columns: ColumnDef<T, unknown>[]
  actionBar?: React.ReactNode
  rowActions?: React.ReactNode
  enableAdvancedFilter?: boolean
  initialSorting?: ExtendedColumnSort<T>[]
  onRowAction?: (action: BaseStockRequestRowAction<T>) => void
}

export function SharedStockRequestsTable<T = BaseStockRequestTableData>({
  data,
  pageCount,
  columns,
  actionBar,
  rowActions,
  enableAdvancedFilter = false,
  initialSorting = [{ id: "createdAt" as Extract<keyof T, string>, desc: true }],
}: SharedStockRequestsTableProps<T>) {
  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    enableAdvancedFilter,
    initialState: {
      sorting: initialSorting,
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => (originalRow as BaseStockRequestTableData).id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable
        table={table}
        actionBar={actionBar}
      >
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      
      {rowActions}
    </>
  )
}
