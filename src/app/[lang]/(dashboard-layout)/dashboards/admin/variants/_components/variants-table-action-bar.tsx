"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, Trash2 } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { VariantWithCategory } from "../types"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"

const _actions = ["update-category", "export", "delete"] as const

type Action = (typeof _actions)[number]

interface VariantsTableActionBarProps {
  table: Table<VariantWithCategory>
}

export function VariantsTableActionBar({ table }: VariantsTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  const onVariantExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  const onVariantDelete = React.useCallback(() => {
    setCurrentAction("delete")
    startTransition(async () => {
      // TODO: Implement delete variants action
      toast.success(`${rows.length} variant(s) will be deleted`)
      table.toggleAllRowsSelected(false)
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
        <PermissionGate permission="variants:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export variants"
            isPending={getIsActionPending("export")}
            onClick={onVariantExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="variants:manage">
          <DataTableActionBarAction
            size="icon"
            tooltip="Delete variants"
            isPending={getIsActionPending("delete")}
            onClick={onVariantDelete}
          >
            <Trash2 />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
