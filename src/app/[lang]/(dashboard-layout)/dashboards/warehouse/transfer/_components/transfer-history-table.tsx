"use client"

import * as React from "react"

import type {
  getTransferCategoryCounts,
  getTransferHistory,
  getTransferPeriodCounts,
} from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getTransferHistoryTableColumns } from "./transfer-history-table-columns"

interface TransferHistoryTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getTransferHistory>>,
      Awaited<ReturnType<typeof getTransferCategoryCounts>>,
      Awaited<ReturnType<typeof getTransferPeriodCounts>>,
    ]
  >
}

export function TransferHistoryTable({ promises }: TransferHistoryTableProps) {
  const [{ data, pageCount, totalCount }, categoryCounts, periodCounts] =
    React.use(promises)

  const columns = React.useMemo(
    () =>
      getTransferHistoryTableColumns({
        categoryCounts,
        periodCounts,
      }),
    [categoryCounts, periodCounts]
  )

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    filteredRowCount: totalCount,
    totalRowCount: totalCount,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "transferredAt", desc: true }],
    },
    getRowId: (originalRow) => originalRow.id,
    shallow: false,
    clearOnDefault: true,
  })

  const newTransfersCount = data.filter((transfer) => transfer.isNew).length

  return (
    <>
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold tracking-tight">
                Transfer History
              </CardTitle>
              <CardDescription>
                View all stock transfers received by your warehouse
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="font-medium">
                {data.length} Transfer{data.length !== 1 ? "s" : ""}
              </Badge>
              {newTransfersCount > 0 && (
                <Badge
                  variant="default"
                  className="bg-green-600 text-white hover:bg-green-700"
                >
                  {newTransfersCount} New
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      <DataTable table={table}>
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
    </>
  )
}
