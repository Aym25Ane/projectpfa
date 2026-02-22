"use client"

import type { Table } from "@tanstack/react-table"

import { PermissionGate } from "@/components/auth/permission-gate"
import { EngagementByDeviceTableViewOptions } from "./engagement-by-device-table-view-options"

interface EngagementByDeviceTableToolbarProps<TTable> {
  table: Table<TTable>
}

export function EngagementByDeviceTableToolbar<TTable>({
  table,
}: EngagementByDeviceTableToolbarProps<TTable>) {
  return (
    <div>
      <PermissionGate permission="analytics:view">
        <EngagementByDeviceTableViewOptions table={table} />
      </PermissionGate>
    </div>
  )
}
