"use client"

import * as React from "react"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import { Archive, Download, UserCheck } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { UserWithRoles } from "./users-table-columns"

import { exportTableToCSV } from "@/lib/export"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { archiveUsers, updateUsers } from "../_lib/actions"
import { SELLER_TYPE_LABELS } from "../_lib/constants"

const _actions = ["update-verification", "export", "archive"] as const

type Action = (typeof _actions)[number]

interface UsersTableActionBarProps {
  table: Table<UserWithRoles>
}

export function UsersTableActionBar({ table }: UsersTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onVerificationUpdate = React.useCallback(
    (isVerified: boolean) => {
      setCurrentAction("update-verification")
      startTransition(async () => {
        const { error } = await updateUsers({
          ids: rows.map((row) => row.original.id),
          isVerifiedByAdmin: isVerified,
        })

        if (error) {
          toast.error(error)
          return
        }
        toast.success(`Users ${isVerified ? "verified" : "unverified"}`)
      })
    },
    [rows]
  )

  const onUserExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
        formatters: {
          sellerType: (value: string) => {
            const key = value as keyof typeof SELLER_TYPE_LABELS
            return key in SELLER_TYPE_LABELS ? SELLER_TYPE_LABELS[key] : value
          },
        },
      })
    })
  }, [table])

  const onUserArchive = React.useCallback(() => {
    setCurrentAction("archive")
    startTransition(async () => {
      const { data, error } = await archiveUsers({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success(`${data?.archivedCount ?? rows.length} user(s) archived`)
    })
  }, [rows, table])

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
        <PermissionGate permission="users:manage">
          <Select
            onValueChange={(value: string) =>
              onVerificationUpdate(value === "verified")
            }
          >
            <SelectTrigger asChild>
              <DataTableActionBarAction
                size="icon"
                tooltip="Update verification"
                isPending={getIsActionPending("update-verification")}
              >
                <UserCheck />
              </DataTableActionBarAction>
            </SelectTrigger>
            <SelectContent align="center">
              <SelectGroup>
                <SelectItem value="verified">Verify Users</SelectItem>
                <SelectItem value="unverified">Unverify Users</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </PermissionGate>
        <PermissionGate permission="users:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export users"
            isPending={getIsActionPending("export")}
            onClick={onUserExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="users:manage">
          <DataTableActionBarAction
            size="icon"
            tooltip="Archive users"
            isPending={getIsActionPending("archive")}
            onClick={onUserArchive}
          >
            <Archive />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
