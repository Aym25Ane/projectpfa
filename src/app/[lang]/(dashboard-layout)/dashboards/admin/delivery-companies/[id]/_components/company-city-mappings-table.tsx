"use client"

import * as React from "react"
import { MapPin } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  CompanyCityMappingRow,
  getCompanyCityMappingStatusCounts,
  getCompanyCityMappings,
} from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CompanyCityMappingsTableActionBar } from "./company-city-mappings-table-action-bar"
import { getCompanyCityMappingsTableColumns } from "./company-city-mappings-table-columns"
import { UpdateCompanyCityMappingSheet } from "./update-company-city-mapping-sheet"

interface CompanyCityMappingsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getCompanyCityMappings>>,
      Awaited<ReturnType<typeof getCompanyCityMappingStatusCounts>>,
    ]
  >
  companyId: number
}

export function CompanyCityMappingsTable({
  promises,
  companyId,
}: CompanyCityMappingsTableProps) {
  const [{ data, pageCount, total }, statusCounts] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<CompanyCityMappingRow> | null>(null)

  const statusCountsRecord = React.useMemo(() => {
    const record: Record<string, number> = {}
    statusCounts.forEach((entry) => {
      record[entry.isActive ? "true" : "false"] = entry.count
    })
    return record
  }, [statusCounts])

  const columns = React.useMemo(
    () =>
      getCompanyCityMappingsTableColumns({
        companyId,
        statusCounts: statusCountsRecord,
        setRowAction,
      }),
    [companyId, statusCountsRecord]
  )

  const { table } = useDataTable({
    data,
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
        actionBar={
          <CompanyCityMappingsTableActionBar
            table={table}
            companyId={companyId}
          />
        }
      >
        <DataTableToolbar table={table}>
          <Button size="sm" variant="outline" className="h-8" disabled>
            <MapPin className="mr-2 size-4" />
            Synced via API
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>

      <UpdateCompanyCityMappingSheet
        open={rowAction?.variant === "update"}
        onOpenChange={() => setRowAction(null)}
        companyId={companyId}
        mapping={rowAction?.row.original ?? null}
      />
    </>
  )
}
