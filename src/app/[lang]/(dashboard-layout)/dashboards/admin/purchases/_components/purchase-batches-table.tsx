"use client"

import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import type {
  getPurchaseBatches,
  getPurchaseBatchAdminCounts,
} from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getPurchaseBatchesTableColumns } from "./purchase-batches-table-columns"

interface PurchaseBatchesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getPurchaseBatches>>,
      Awaited<ReturnType<typeof getPurchaseBatchAdminCounts>>,
    ]
  >
}

export function PurchaseBatchesTable({ promises }: PurchaseBatchesTableProps) {
  const [{ data, pageCount, totalCount }, adminCounts] = React.use(promises)

  const columns = React.useMemo(
    () =>
      getPurchaseBatchesTableColumns({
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
            <Link href="/dashboards/admin/purchases/new">
              <Plus className="mr-2 size-4" />
              New Purchase
            </Link>
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
    </>
  )
}
