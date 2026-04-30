"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { Plus } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import type { DataTableRowAction } from "@/types/data-table"
import type {
  getProductVariantTypeCounts,
  getProductVariants,
} from "../_lib/queries"
import type { ProductVariantWithDetails } from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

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
      Awaited<ReturnType<typeof getProductVariantTypeCounts>>,
    ]
  >
  dictionary: DictionaryType["adminDashboard"]["productVariants"]
}

export function ProductVariantsTable({
  promises,
  dictionary,
}: ProductVariantsTableProps) {
  const params = useParams()
  const locale = params.lang as LocaleType
  const router = useRouter()
  const [{ data, pageCount, totalCount }, variantTypeCounts] =
    React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<ProductVariantWithDetails> | null>(null)

  const columns = React.useMemo(
    () =>
      getProductVariantColumns({
        dictionary,
        variantTypeCounts,
        onEdit: (variant) => {
          // Navigate to edit page
          router.push(
            ensureLocalizedPathname(
              `/dashboards/admin/products-variants/${variant.id}/edit`,
              locale
            )
          )
        },
        onDelete: (variant) => {
          setRowAction({
            variant: "delete",
            row: { original: variant, toggleSelected: () => {} } as any,
          })
        },
      }),
    [dictionary, locale, router, variantTypeCounts]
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
            onClick={() =>
              router.push(
                ensureLocalizedPathname(
                  "/dashboards/admin/products-variants/create",
                  locale
                )
              )
            }
            size="sm"
            className="h-8"
          >
            <Plus className="mr-2 size-4" />
            {dictionary.actions.createVariant}
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteProductVariantDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        variant={rowAction?.row.original ? rowAction?.row.original : null}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
        dictionary={dictionary}
      />
    </>
  )
}
