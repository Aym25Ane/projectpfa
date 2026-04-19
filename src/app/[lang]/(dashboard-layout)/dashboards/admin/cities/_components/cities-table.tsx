"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  getActiveWarehousesForCities,
  getCities,
  getCityStatusCounts,
} from "../_lib/queries"
import type { CityWithRelations } from "../types"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CitiesTableActionBar } from "./cities-table-action-bar"
import { getCitiesTableColumns } from "./cities-table-columns"
import { CreateCitySheet } from "./create-city-sheet"
import { DeleteCitiesDialog } from "./delete-cities-dialog"
import { UpdateCitySheet } from "./update-city-sheet"

interface CitiesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getCities>>,
      Awaited<ReturnType<typeof getCityStatusCounts>>,
      Awaited<ReturnType<typeof getActiveWarehousesForCities>>,
    ]
  >
}

export function CitiesTable({ promises }: CitiesTableProps) {
  const [{ data, pageCount, total }, statusCounts, warehouses] =
    React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<CityWithRelations> | null>(null)
  const [showCreateSheet, setShowCreateSheet] = React.useState(false)

  const statusCountsRecord = React.useMemo(() => {
    const record: Record<string, number> = {}
    statusCounts.forEach((entry) => {
      record[entry.isActive ? "true" : "false"] = entry.count
    })
    return record
  }, [statusCounts])

  const columns = React.useMemo(
    () =>
      getCitiesTableColumns({
        statusCounts: statusCountsRecord,
        setRowAction,
      }),
    [statusCountsRecord]
  )

  const { table } = useDataTable({
    data: data as CityWithRelations[],
    columns,
    pageCount,
    filteredRowCount: total,
    totalRowCount: total,
    enableAdvancedFilter: false,
    initialState: {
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
        actionBar={<CitiesTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <PermissionGate permission="delivery-fees:manage">
            <Button
              onClick={() => setShowCreateSheet(true)}
              size="sm"
              className="h-8"
            >
              <Plus className="mr-2 size-4" />
              Create City
            </Button>
          </PermissionGate>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>

      <UpdateCitySheet
        open={rowAction?.variant === "update"}
        onOpenChange={() => setRowAction(null)}
        city={rowAction?.row.original ?? null}
        warehouses={warehouses}
      />

      <CreateCitySheet
        open={showCreateSheet}
        onOpenChange={setShowCreateSheet}
        warehouses={warehouses}
      />

      <DeleteCitiesDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        cities={rowAction?.row.original ? [rowAction.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
