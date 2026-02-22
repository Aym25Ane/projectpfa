"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  getUserRoleCounts,
  getUserVerificationCounts,
  getUsers,
} from "../_lib/queries"
import type { UserWithRoles } from "./users-table-columns"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CreateUserSheet } from "./create-user-sheet"
import { DeleteUsersDialog } from "./delete-user-dialog"
import { UpdateUserSheet } from "./update-user-sheet"
import { UsersTableActionBar } from "./users-table-action-bar"
import { getUsersTableColumns } from "./users-table-columns"

interface UsersTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getUsers>>,
      Awaited<ReturnType<typeof getUserVerificationCounts>>,
      Awaited<ReturnType<typeof getUserRoleCounts>>,
    ]
  >
}

export function UsersTable({ promises }: UsersTableProps) {
  const [{ data, pageCount, totalCount }, verificationCounts, roleCounts] =
    React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<UserWithRoles> | null>(null)
  const [showCreateUserSheet, setShowCreateUserSheet] = React.useState(false)

  const columns = React.useMemo(
    () =>
      getUsersTableColumns({
        verificationCounts,
        roleCounts,
        setRowAction,
      }),
    [verificationCounts, roleCounts]
  )

  const { table } = useDataTable({
    data: data as UserWithRoles[],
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
      <DataTable
        table={table}
        actionBar={<UsersTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <PermissionGate permission="users:manage">
            <Button
              onClick={() => setShowCreateUserSheet(true)}
              size="sm"
              className="h-8"
            >
              <Plus className="mr-2 size-4" />
              Create User
            </Button>
          </PermissionGate>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <UpdateUserSheet
        open={rowAction?.variant === "update"}
        onOpenChange={() => setRowAction(null)}
        user={rowAction?.row.original ?? null}
      />
      <CreateUserSheet
        open={showCreateUserSheet}
        onOpenChange={setShowCreateUserSheet}
      />
      <DeleteUsersDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        users={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
