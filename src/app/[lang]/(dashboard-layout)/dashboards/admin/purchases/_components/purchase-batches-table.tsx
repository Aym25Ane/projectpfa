"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Plus } from "lucide-react"

import type { LocaleType } from "@/types"
import type { AdminDashboardDictionary } from "@/types"
import type { Warehouse } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/types"
import type {
  getPurchaseBatchAdminCounts,
  getPurchaseBatches,
  getPurchaseTransferWarehouses,
} from "../_lib/queries"

import { ensureLocalizedPathname } from "@/lib/i18n"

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
      Awaited<ReturnType<typeof getPurchaseTransferWarehouses>>,
    ]
  >
  dictionary: AdminDashboardDictionary["purchases"]["list"]
}

export function PurchaseBatchesTable({
  promises,
  dictionary,
}: PurchaseBatchesTableProps) {
  const params = useParams()
  const locale = params.lang as LocaleType
  const [{ data, pageCount, totalCount }, adminCounts, warehouses] =
    React.use(promises)

  const columns = React.useMemo(
    () =>
      getPurchaseBatchesTableColumns({
        adminCounts,
        warehouses: warehouses as Warehouse[],
        dictionary: dictionary.table,
      }),
    [adminCounts, warehouses, dictionary.table]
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
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/admin/purchases/new",
                locale
              )}
            >
              <Plus className="mr-2 size-4" />
              {dictionary.actions.newPurchase}
            </Link>
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
    </>
  )
}
