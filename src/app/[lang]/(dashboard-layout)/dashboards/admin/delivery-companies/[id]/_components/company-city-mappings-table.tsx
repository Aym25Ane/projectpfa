"use client"

import * as React from "react"
import { MapPin, Unplug } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  CompanyCityMappingRow,
  getCompanyCityMappingProviderCounts,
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
      Awaited<ReturnType<typeof getCompanyCityMappingProviderCounts>>,
    ]
  >
  companyId: number
}

export function CompanyCityMappingsTable({
  promises,
  companyId,
}: CompanyCityMappingsTableProps) {
  const [{ data, pageCount, total }, statusCounts, providerCounts] =
    React.use(promises)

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
        providerCounts,
        setRowAction,
      }),
    [companyId, statusCountsRecord, providerCounts]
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

  const mappingStatusColumn = table.getColumn("mappingStatus")
  const mappingStatusFilter = mappingStatusColumn?.getFilterValue()
  const isShowingUnmappedOnly =
    Array.isArray(mappingStatusFilter) &&
    mappingStatusFilter.length === 1 &&
    mappingStatusFilter[0] === "unmapped"

  const handleToggleUnmappedPreset = React.useCallback(() => {
    if (!mappingStatusColumn) return

    mappingStatusColumn.setFilterValue(
      isShowingUnmappedOnly ? undefined : ["unmapped"]
    )
  }, [isShowingUnmappedOnly, mappingStatusColumn])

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
          <Button
            size="sm"
            variant={isShowingUnmappedOnly ? "default" : "outline"}
            className="h-8"
            onClick={handleToggleUnmappedPreset}
          >
            <Unplug className="mr-2 size-4" />
            {isShowingUnmappedOnly
              ? "Showing Unmapped"
              : `Show Unmapped (${providerCounts.unmapped})`}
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
