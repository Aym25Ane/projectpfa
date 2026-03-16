"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { getContent } from "../_lib/queries"
import type { ContentWithAuthor } from "../types"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { ContentTableActionBar } from "./content-table-action-bar"
import { getContentTableColumns } from "./content-table-columns"
import { DeleteContentDialog } from "./delete-content-dialog"

interface ContentTableProps {
  promises: Promise<[Awaited<ReturnType<typeof getContent>>]>
}

export function ContentTable({ promises }: ContentTableProps) {
  const [{ data, pageCount, totalCount }] = React.use(promises)
  const router = useRouter()

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<ContentWithAuthor> | null>(null)

  const columns = React.useMemo(
    () =>
      getContentTableColumns({
        setRowAction,
      }),
    []
  )

  const { table } = useDataTable({
    data: data as ContentWithAuthor[],
    columns,
    pageCount,
    filteredRowCount: totalCount,
    totalRowCount: totalCount,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => originalRow.id,
    shallow: false,
    clearOnDefault: true,
  })

  // Navigate to edit page when update action is triggered
  React.useEffect(() => {
    if (rowAction?.variant === "update") {
      router.push(`/dashboards/admin/content/${rowAction.row.original.id}/edit`)
      setRowAction(null)
    }
  }, [rowAction, router])

  return (
    <>
      <DataTable
        table={table}
        actionBar={<ContentTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <PermissionGate permission="content:create">
            <Button
              onClick={() => router.push("/dashboards/admin/content/new")}
              size="sm"
              className="h-8"
            >
              <Plus className="mr-2 size-4" />
              Create Content
            </Button>
          </PermissionGate>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <DeleteContentDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        content={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
