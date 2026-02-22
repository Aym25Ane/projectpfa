"use client"

import * as React from "react"
import { StockRequestStatus } from "@prisma/client"
import { SelectTrigger } from "@radix-ui/react-select"
import { toast } from "sonner"
import {
  Calculator,
  Check,
  Download,
  Eye,
  FileText,
  Package,
  Trash2,
  X,
} from "lucide-react"

import type { Table } from "@tanstack/react-table"
import type {
  StockRequestRowAction,
  StockRequestTableConfig,
  StockRequestTableData,
} from "../_lib/types"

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
import { updateStockRequestStatus } from "../_lib/actions"

const _actions = [
  "update-status",
  "review",
  "approve",
  "reject",
  "partial",
  "fulfill",
  "complete",
  "export",
  "delete",
] as const

type Action = (typeof _actions)[number]

interface StockRequestsTableActionBarProps {
  table: Table<StockRequestTableData>
  config: StockRequestTableConfig
  setRowAction: React.Dispatch<
    React.SetStateAction<StockRequestRowAction | null>
  >
}

export function StockRequestsTableActionBar({
  table,
  config,
  setRowAction,
}: StockRequestsTableActionBarProps) {
  const rows = table.getFilteredSelectedRowModel().rows
  const [isPending, startTransition] = React.useTransition()
  const [currentAction, setCurrentAction] = React.useState<Action | null>(null)

  const getIsActionPending = React.useCallback(
    (action: Action) => isPending && currentAction === action,
    [isPending, currentAction]
  )

  // Context-aware status checks
  const isAdminContext = config.showAdminActions

  // Get selected row for single-row actions (prefixed with _ to indicate intentionally unused for now)
  const _selectedRow = rows.length === 1 ? rows[0] : null

  // Check statuses of selected rows
  const selectedStatuses = rows.map((row) => row.original.status)

  // Can review PENDING requests
  const canReview = selectedStatuses.some((status) => status === "PENDING")

  // Can approve REVIEWING requests
  const canApprove = selectedStatuses.some((status) => status === "REVIEWING")

  // Can reject PENDING or REVIEWING requests
  const canReject = selectedStatuses.some((status) =>
    ["PENDING", "REVIEWING"].includes(status)
  )

  // Can fulfill requests that are APPROVED, PARTIALLY_APPROVED
  const canFulfill = selectedStatuses.some((status) =>
    ["APPROVED", "PARTIALLY_APPROVED"].includes(status)
  )

  // Can complete FULFILLING requests
  const canComplete = selectedStatuses.some((status) => status === "FULFILLING")

  // Can delete only admin and only CANCELLED requests
  const canDelete =
    isAdminContext && selectedStatuses.every((status) => status === "CANCELLED")

  const onStatusUpdate = React.useCallback(
    (status: StockRequestStatus) => {
      setCurrentAction("update-status")
      startTransition(async () => {
        const { success, error } = await updateStockRequestStatus({
          ids: rows.map((row) => row.original.id),
          status,
        })

        if (error) {
          toast.error(error)
          return
        }
        if (success) {
          toast.success(success)
        }
      })
    },
    [rows]
  )

  const onStockRequestExport = React.useCallback(() => {
    setCurrentAction("export")
    startTransition(() => {
      exportTableToCSV(table, {
        excludeColumns: ["select", "actions"],
        onlySelected: true,
      })
    })
  }, [table])

  // Handler to trigger dialog for bulk actions
  // For now, we'll use the first selected row for dialog-based actions
  const handleBulkAction = React.useCallback(
    (variant: StockRequestRowAction["variant"]) => {
      if (rows.length >= 1) {
        setRowAction({ row: rows[0], variant })
      }
    },
    [rows, setRowAction]
  )

  return (
    <DataTableActionBar table={table} visible={rows.length > 0}>
      <DataTableActionBarSelection table={table} />
      <Separator
        orientation="vertical"
        className="hidden data-[orientation=vertical]:h-5 sm:block"
      />
      <div className="flex items-center gap-1.5">
        <PermissionGate permission="stock-requests:approve">
          {/* Review Action - For PENDING requests */}
          {canReview && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Start reviewing"
              isPending={getIsActionPending("review")}
              onClick={() => handleBulkAction("review")}
            >
              <Eye />
            </DataTableActionBarAction>
          )}

          {/* Approve Action - For REVIEWING requests */}
          {canApprove && (
            <>
              <DataTableActionBarAction
                size="icon"
                tooltip="Approve"
                isPending={getIsActionPending("approve")}
                onClick={() => handleBulkAction("approve")}
              >
                <Check />
              </DataTableActionBarAction>

              {/* Partial Approval */}
              <DataTableActionBarAction
                size="icon"
                tooltip="Partial approval"
                isPending={getIsActionPending("partial")}
                onClick={() => handleBulkAction("partial")}
              >
                <Calculator />
              </DataTableActionBarAction>
            </>
          )}

          {/* Reject Action */}
          {canReject && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Reject"
              isPending={getIsActionPending("reject")}
              onClick={() => handleBulkAction("reject")}
            >
              <X />
            </DataTableActionBarAction>
          )}

          {/* Fulfill Action - For APPROVED/PARTIALLY_APPROVED requests */}
          {canFulfill && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Start fulfillment"
              isPending={getIsActionPending("fulfill")}
              onClick={() => handleBulkAction("fulfill")}
            >
              <Package />
            </DataTableActionBarAction>
          )}

          {/* Complete Action - For FULFILLING requests */}
          {canComplete && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Complete and transfer stock"
              isPending={getIsActionPending("complete")}
              onClick={() => handleBulkAction("complete")}
            >
              <Check className="text-green-600" />
            </DataTableActionBarAction>
          )}

          {/* Show separator if there are any status actions */}
          {(canReview ||
            canApprove ||
            canReject ||
            canFulfill ||
            canComplete) && (
            <Separator
              orientation="vertical"
              className="hidden data-[orientation=vertical]:h-5 sm:block"
            />
          )}

          {/* Status Update Dropdown - Admin only for manual status changes */}
          {/* Note: COMPLETED status is not in the dropdown - use the Complete button instead */}
          {isAdminContext && (
            <Select
              onValueChange={(value: string) =>
                onStatusUpdate(value as StockRequestStatus)
              }
            >
              <SelectTrigger asChild>
                <DataTableActionBarAction
                  size="icon"
                  tooltip="Manual status update"
                  isPending={getIsActionPending("update-status")}
                >
                  <FileText />
                </DataTableActionBarAction>
              </SelectTrigger>
              <SelectContent align="center">
                <SelectGroup>
                  <SelectItem value={StockRequestStatus.PENDING}>
                    Set as Pending
                  </SelectItem>
                  <SelectItem value={StockRequestStatus.REVIEWING}>
                    Set as Reviewing
                  </SelectItem>
                  <SelectItem value={StockRequestStatus.APPROVED}>
                    Set as Approved
                  </SelectItem>
                  <SelectItem value={StockRequestStatus.PARTIALLY_APPROVED}>
                    Set as Partially Approved
                  </SelectItem>
                  <SelectItem value={StockRequestStatus.REJECTED}>
                    Set as Rejected
                  </SelectItem>
                  <SelectItem value={StockRequestStatus.FULFILLING}>
                    Set as Fulfilling
                  </SelectItem>
                  <SelectItem value={StockRequestStatus.CANCELLED}>
                    Set as Cancelled
                  </SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          )}

          {/* Delete - Admin only for CANCELLED requests */}
          {canDelete && (
            <DataTableActionBarAction
              size="icon"
              tooltip="Delete cancelled requests"
              isPending={getIsActionPending("delete")}
              onClick={() => handleBulkAction("delete")}
            >
              <Trash2 />
            </DataTableActionBarAction>
          )}
        </PermissionGate>

        {/* Export */}
        <PermissionGate permission="stock-requests:view">
          <DataTableActionBarAction
            size="icon"
            tooltip="Export stock requests"
            isPending={getIsActionPending("export")}
            onClick={onStockRequestExport}
          >
            <Download />
          </DataTableActionBarAction>
        </PermissionGate>
      </div>
    </DataTableActionBar>
  )
}
