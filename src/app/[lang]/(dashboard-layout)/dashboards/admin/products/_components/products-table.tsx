"use client"

import * as React from "react"
import Link from "next/link"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  getProducts,
  getProductStatusCounts,
  getProductCategoryCounts,
  getProductVariantTypeCounts,
} from "../_lib/queries"
import type { ProductTableData } from "./products-table-columns"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { getProductsTableColumns } from "./products-table-columns"
import { ProductsTableActionBar } from "./products-table-action-bar"
import { DeleteProductsDialog } from "./delete-products-dialog"

interface ProductsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getProducts>>,
      Awaited<ReturnType<typeof getProductStatusCounts>>,
      Awaited<ReturnType<typeof getProductCategoryCounts>>,
      Awaited<ReturnType<typeof getProductVariantTypeCounts>>,
    ]
  >
}

export function ProductsTable({ promises }: ProductsTableProps) {
  const [{ data, pageCount }, statusCounts, categoryCounts, variantTypeCounts] =
    React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<ProductTableData> | null>(null)

  const columns = React.useMemo(
    () =>
      getProductsTableColumns({
        statusCounts,
        categoryCounts,
        variantTypeCounts,
        setRowAction,
      }),
    [statusCounts, categoryCounts, variantTypeCounts]
  )

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "updatedAt", desc: true }],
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
        actionBar={<ProductsTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <Button asChild size="sm" className="h-8">
            <Link href="/dashboards/admin/products/new">
              <Plus className="mr-2 size-4" />
              Create Product
            </Link>
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteProductsDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        products={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
