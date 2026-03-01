"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Plus } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import type { DataTableRowAction } from "@/types/data-table"
import type {
  getProductCategoryCounts,
  getProductStatusCounts,
  getProductVariantTypeCounts,
  getProducts,
} from "../_lib/queries"
import type { ProductTableData } from "./products-table-columns"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { DeleteProductsDialog } from "./delete-products-dialog"
import { ProductsTableActionBar } from "./products-table-action-bar"
import { getProductsTableColumns } from "./products-table-columns"

interface ProductsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getProducts>>,
      Awaited<ReturnType<typeof getProductStatusCounts>>,
      Awaited<ReturnType<typeof getProductCategoryCounts>>,
      Awaited<ReturnType<typeof getProductVariantTypeCounts>>,
    ]
  >
  dictionary: DictionaryType["adminDashboard"]["products"]["list"]
}

export function ProductsTable({ promises, dictionary }: ProductsTableProps) {
  const params = useParams()
  const locale = params.lang as LocaleType
  const [
    { data, pageCount, totalCount },
    statusCounts,
    categoryCounts,
    variantTypeCounts,
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<ProductTableData> | null>(null)

  const columns = React.useMemo(
    () =>
      getProductsTableColumns({
        statusCounts,
        categoryCounts,
        variantTypeCounts,
        setRowAction,
        dictionary,
      }),
    [statusCounts, categoryCounts, variantTypeCounts, dictionary]
  )

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    filteredRowCount: totalCount,
    totalRowCount: totalCount,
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
        actionBar={
          <ProductsTableActionBar table={table} dictionary={dictionary} />
        }
      >
        <DataTableToolbar table={table}>
          <PermissionGate permission="products:create">
            <Button asChild size="sm" className="h-8">
              <Link
                href={ensureLocalizedPathname(
                  "/dashboards/admin/products/new",
                  locale
                )}
              >
                <Plus className="mr-2 size-4" />
                {dictionary.actions.createProduct}
              </Link>
            </Button>
          </PermissionGate>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteProductsDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        products={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
        dictionary={dictionary}
      />
    </>
  )
}
