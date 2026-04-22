"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, ToggleLeft, ToggleRight } from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type { CompanyCityMappingRow } from "../_lib/queries"

import { exportTableToCSV } from "@/lib/export"

import { Separator } from "@/components/ui/separator"
import { PermissionGate } from "@/components/auth/permission-gate"
import {
  DataTableActionBar,
  DataTableActionBarAction,
  DataTableActionBarSelection,
} from "@/components/data-table/data-table-action-bar"
import { updateCompanyCityMapping } from "../_lib/actions"

const _actions = ["export", "activate", "deactivate"] as const

type Action = (typeof _actions)[number]

interface CompanyCityMappingsTableActionBarProps {
  table: Table<CompanyCityMappingRow>
  companyId: number
}

export function CompanyCityMappingsTableActionBar({
  table,
  companyId,
}: CompanyCityMappingsTableActionBarProps) {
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

  const onToggle = React.useCallback(
    (isActive: boolean, action: Action) => {
      setCurrentAction(action)
      startTransition(async () => {
        let hadError = false

        for (const row of rows) {
          const result = await updateCompanyCityMapping({
            companyId,
            mappingId: row.original.id,
            isActive,
          })

          if (!result.success) {
            hadError = true
            toast.error(result.error || "Failed to update mapping")
            break
          }
        }

        if (!hadError) {
          table.toggleAllRowsSelected(false)
          toast.success(
            `${rows.length} mapping${rows.length === 1 ? "" : "s"} ${isActive ? "activated" : "deactivated"}`
          )
        }
      })
    },
    [companyId, rows, table]
  )

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
        <PermissionGate permission="delivery-companies:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export mappings"
            isPending={getIsActionPending("export")}
            onClick={onExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
        <PermissionGate permission="delivery-companies:manage">
          <DataTableActionBarAction
            size="icon"
            tooltip="Activate mappings"
            isPending={getIsActionPending("activate")}
            onClick={() => onToggle(true, "activate")}
          >
            <ToggleRight />
          </DataTableActionBarAction>
          <DataTableActionBarAction
            size="icon"
            tooltip="Deactivate mappings"
            isPending={getIsActionPending("deactivate")}
            onClick={() => onToggle(false, "deactivate")}
          >
            <ToggleLeft />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
