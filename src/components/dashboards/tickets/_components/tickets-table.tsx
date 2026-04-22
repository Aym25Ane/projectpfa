"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { TicketWithRelations } from "../types"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CreateTicketDialog } from "./create-ticket-dialog"
import { getTicketTableColumns } from "./tickets-table-columns"

interface TicketsTableProps {
  promises: Promise<
    [
      { data: TicketWithRelations[]; pageCount: number; totalCount: number },
      Record<string, number>, // status counts
      Record<string, number>, // priority counts
      Array<{ id: string; name: string; email: string }>, // assignable users
    ]
  >
  isAdminContext?: boolean
  dashboardPath?: string // e.g., "admin", "seller", "warehouse"
  useCreateDialog?: boolean // Whether to use dialog or navigate to separate page
}

export function TicketsTable({
  promises,
  isAdminContext = false,
  dashboardPath = "admin",
  useCreateDialog = false,
}: TicketsTableProps) {
  const [
    { data, pageCount, totalCount },
    statusCounts,
    priorityCounts,
    assignableUsers,
  ] = React.use(promises)

  const [, setRowAction] =
    React.useState<DataTableRowAction<TicketWithRelations> | null>(null)

  const columns = React.useMemo(
    () =>
      getTicketTableColumns({
        statusCounts,
        priorityCounts,
        assignableUsers,
        isAdminContext,
        dashboardPath,
        setRowAction,
      }),
    [
      statusCounts,
      priorityCounts,
      assignableUsers,
      isAdminContext,
      dashboardPath,
    ]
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
    getRowId: (originalRow) => originalRow.id,
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable table={table}>
        <DataTableToolbar table={table}>
          {useCreateDialog ? (
            <CreateTicketDialog dashboardPath={dashboardPath}>
              <Button size="sm" className="h-8">
                <Plus className="mr-2 size-4" />
                Create Ticket
              </Button>
            </CreateTicketDialog>
          ) : (
            <Button asChild size="sm" className="h-8">
              <a href={`/dashboards/${dashboardPath}/support/tickets/new`}>
                <Plus className="mr-2 size-4" />
                Create Ticket
              </a>
            </Button>
          )}
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>

      {/* TODO: Add delete dialog when implementing */}
      {/* 
      <DeleteTicketsDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        tickets={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
      */}
    </>
  )
}
