"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { getWarehouses } from "../_lib/queries"
import type { WarehouseWithManagers } from "../types"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CreateWarehouseSheet } from "./create-warehouse-sheet"
import { DeleteWarehousesDialog } from "./delete-warehouse-dialog"
import { UpdateWarehouseSheet } from "./update-warehouse-sheet"
import { WarehouseRoutingMappingSheet } from "./warehouse-routing-mapping-sheet"
import { WarehousesTableActionBar } from "./warehouses-table-action-bar"
import { getWarehousesTableColumns } from "./warehouses-table-columns"

interface WarehousesTableProps {
  promises: Promise<[Awaited<ReturnType<typeof getWarehouses>>]>
}

export function WarehousesTable({ promises }: WarehousesTableProps) {
  const [{ data, pageCount, totalCount }] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<WarehouseWithManagers> | null>(null)
  const [showCreateWarehouseSheet, setShowCreateWarehouseSheet] =
    React.useState(false)

  const columns = React.useMemo(
    () =>
      getWarehousesTableColumns({
        setRowAction,
      }),
    []
  )

  const { table } = useDataTable({
    data: data as WarehouseWithManagers[],
    columns,
    pageCount,
    filteredRowCount: totalCount,
    totalRowCount: totalCount,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable
        table={table}
        actionBar={<WarehousesTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <PermissionGate permission="warehouses:manage">
            <Button
              onClick={() => setShowCreateWarehouseSheet(true)}
              size="sm"
              className="h-8"
            >
              <Plus className="mr-2 size-4" />
              Create Warehouse
            </Button>
          </PermissionGate>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <UpdateWarehouseSheet
        open={rowAction?.variant === "update"}
        onOpenChange={() => setRowAction(null)}
        warehouse={rowAction?.row.original ?? null}
      />
      <WarehouseRoutingMappingSheet
        open={rowAction?.variant === "routing"}
        onOpenChange={() => setRowAction(null)}
        warehouseId={rowAction?.row.original?.id ?? 0}
        warehouseName={rowAction?.row.original?.name ?? "Warehouse"}
      />
      <CreateWarehouseSheet
        open={showCreateWarehouseSheet}
        onOpenChange={setShowCreateWarehouseSheet}
      />
      <DeleteWarehousesDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        warehouses={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
