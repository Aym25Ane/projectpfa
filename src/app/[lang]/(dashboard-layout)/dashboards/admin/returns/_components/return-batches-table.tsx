"use client"

import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import type {
  getReturnBatches,
  getReturnBatchAdminCounts,
} from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getReturnBatchesTableColumns } from "./return-batches-table-columns"

interface ReturnBatchesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getReturnBatches>>,
      Awaited<ReturnType<typeof getReturnBatchAdminCounts>>,
    ]
  >
}

export function ReturnBatchesTable({ promises }: ReturnBatchesTableProps) {
  const [{ data, pageCount, totalCount }, adminCounts] = React.use(promises)

  const columns = React.useMemo(
    () =>
      getReturnBatchesTableColumns({
        adminCounts,
      }),
    [adminCounts]
  )

  const { table } = useDataTable({
    data,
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
      <DataTable table={table}>
        <DataTableToolbar table={table}>
          <Button asChild size="sm" className="h-8">
            <Link href="/dashboards/admin/returns/new">
              <Plus className="mr-2 size-4" />
              New Return
            </Link>
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
    </>
  )
}
