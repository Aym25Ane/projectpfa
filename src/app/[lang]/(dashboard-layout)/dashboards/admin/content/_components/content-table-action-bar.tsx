"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, Pin, PinOff, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { ContentWithAuthor } from "../types"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { deleteContent, toggleContentPin } from "../_lib/actions"

const _actions = ["export", "delete", "pin", "unpin"] as const

type Action = (typeof _actions)[number]

interface ContentTableActionBarProps {
  table: Table<ContentWithAuthor>
}

export function ContentTableActionBar({ table }: ContentTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      const { error } = await deleteContent({
        ids: rows.map((row) => row.original.id),
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success("Content deleted")
    })
  }, [rows, table])

  const onPin = React.useCallback(() => {
    setCurrentAction("pin")
    startTransition(async () => {
      const { error } = await toggleContentPin({
        ids: rows.map((row) => row.original.id),
        isPinned: true,
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success("Content pinned")
    })
  }, [rows, table])

  const onUnpin = React.useCallback(() => {
    setCurrentAction("unpin")
    startTransition(async () => {
      const { error } = await toggleContentPin({
        ids: rows.map((row) => row.original.id),
        isPinned: false,
      })

      if (error) {
        toast.error(error)
        return
      }
      table.toggleAllRowsSelected(false)
      toast.success("Content unpinned")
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
        <PermissionGate permission="content:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export content"
            isPending={getIsActionPending("export")}
            onClick={onExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="content:update">
          <DataTableActionBarAction
            size="icon"
            tooltip="Pin content"
            isPending={getIsActionPending("pin")}
            onClick={onPin}
          >
            <Pin />
          </DataTableActionBarAction>
          <DataTableActionBarAction
            size="icon"
            tooltip="Unpin content"
            isPending={getIsActionPending("unpin")}
            onClick={onUnpin}
          >
            <PinOff />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="content:delete">
          <DataTableActionBarAction
            size="icon"
            tooltip="Delete content"
            isPending={getIsActionPending("delete")}
            onClick={onDelete}
          >
            <Trash2 />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
