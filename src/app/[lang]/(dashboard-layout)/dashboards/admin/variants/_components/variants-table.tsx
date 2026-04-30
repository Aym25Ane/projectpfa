"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { DataTableRowAction } from "@/types/data-table"
import type { getVariantCategoryCounts, getVariants } from "../_lib/queries"
import type { VariantWithCategory } from "../types"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { DeleteVariantDialog } from "./delete-variant-dialog"
import { VariantFormDialog } from "./variant-form-dialog"
import { VariantsTableActionBar } from "./variants-table-action-bar"
import { getColumns } from "./variants-table-columns"

interface VariantsTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getVariants>>,
      Awaited<ReturnType<typeof getVariantCategoryCounts>>,
    ]
  >
  dictionary: DictionaryType["adminDashboard"]["variants"]
}

export function VariantsTable({ promises, dictionary }: VariantsTableProps) {
  const [{ data, pageCount, totalCount }, categoryCounts] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<VariantWithCategory> | null>(null)

  const [createDialogOpen, setCreateDialogOpen] = React.useState(false)
  const [editDialogOpen, setEditDialogOpen] = React.useState(false)
  const [selectedVariant, setSelectedVariant] =
    React.useState<VariantWithCategory | null>(null)

  const columns = React.useMemo(
    () =>
      getColumns({
        categoryCounts,
        dictionary,
        onEdit: (variant) => {
          setTimeout(() => {
            setSelectedVariant(variant)
            setEditDialogOpen(true)
          }, 0)
        },
        onDelete: (variant) => {
          setTimeout(() => {
            setRowAction({
              variant: "delete",
              row: { original: variant, toggleSelected: () => {} } as any,
            })
          }, 0)
        },
      }),
    [categoryCounts, dictionary]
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
    getRowId: (originalRow) => `${originalRow.category}-${originalRow.id}`,
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable
        table={table}
        actionBar={
          <VariantsTableActionBar table={table} dictionary={dictionary} />
        }
      >
        <DataTableToolbar table={table}>
          <Button
            size="sm"
            className="h-8"
            onClick={() => setCreateDialogOpen(true)}
          >
            <Plus className="mr-2 size-4" />
            {dictionary.actions.createVariant}
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteVariantDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        variant={rowAction?.row.original ? rowAction?.row.original : null}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
        dictionary={dictionary}
      />
      <VariantFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onSuccess={() => setCreateDialogOpen(false)}
        dictionary={dictionary}
      />
      <VariantFormDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        variant={selectedVariant}
        onSuccess={() => {
          setEditDialogOpen(false)
          setSelectedVariant(null)
        }}
        dictionary={dictionary}
      />
    </>
  )
}
