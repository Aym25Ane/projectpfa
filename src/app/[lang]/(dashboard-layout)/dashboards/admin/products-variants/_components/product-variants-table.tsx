"use client"

import * as React from "react"
import { Plus } from "lucide-react"
import { useRouter } from "next/navigation"

import type { DataTableRowAction } from "@/types/data-table"
import type { ProductVariantWithDetails } from "../types"
import type { getProductVariants } from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { DeleteProductVariantDialog } from "./delete-product-variant-dialog"
import { getProductVariantColumns } from "./product-variants-table-columns"

interface ProductVariantsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getProductVariants>>,
    ]
  >
}

export function ProductVariantsTable({ promises }: ProductVariantsTableProps) {
  const router = useRouter()
  const [{ data, pageCount, totalCount }] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<ProductVariantWithDetails> | null>(null)

  const columns = React.useMemo(
    () =>
      getProductVariantColumns({
        onEdit: (variant) => {
          // Navigate to edit page
          router.push(`/dashboards/admin/products-variants/${variant.id}/edit`)
        },
        onDelete: (variant) => {
          setRowAction({
            variant: "delete",
            row: { original: variant, toggleSelected: () => {} } as any,
          })
        },
      }),
    [router]
  )

  const { table } = useDataTable({
    data: data as ProductVariantWithDetails[],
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
          <Button
            onClick={() => router.push("/dashboards/admin/products-variants/create")}
            size="sm"
            className="h-8"
          >
            <Plus className="mr-2 size-4" />
            Create Variant
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteProductVariantDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        variant={rowAction?.row.original ? rowAction?.row.original : null}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
