"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Ellipsis, MessageSquare, User, UserCheck } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { TicketWithRelations } from "../types"

import { formatDate, formatRelativeTime } from "@/lib/format"
import { getErrorMessage } from "@/lib/handle-error"
import { localizeHrefForCurrentPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { assignTicket, updateTicket } from "../_lib/actions"
import {
  TicketCategoryBadge,
  TicketPriorityBadge,
  TicketStatusBadge,
} from "./ticket-badges"

// Actions cell component to properly use React hooks
interface ActionsCellProps {
  row: any // Use any to avoid complex Row<T> typing
  isAdminContext: boolean
  dashboardPath: string
  assignableUsers: Array<{ id: string; name: string; email: string }>
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<TicketWithRelations> | null>
  >
}

function ActionsCell({
  row,
  isAdminContext,
  dashboardPath,
  assignableUsers,
  setRowAction,
}: ActionsCellProps) {
  const [isUpdatePending, startUpdateTransition] = React.useTransition()
  const [isAssignPending, startAssignTransition] = React.useTransition()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Open menu"
          variant="ghost"
          className="flex size-8 p-0 data-[state=open]:bg-muted"
        >
          <Ellipsis className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem asChild>
          <Link
            href={localizeHrefForCurrentPathname(
              `/dashboards/${dashboardPath}/support/tickets/${row.original.id}`
            )}
          >
            View Details
          </Link>
        </DropdownMenuItem>

        {/* Status Updates */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Status</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={row.original.status}
              onValueChange={(value) => {
                startUpdateTransition(() => {
                  toast.promise(
                    updateTicket({
                      id: row.original.id,
                      status: value as any,
                    }),
                    {
                      loading: "Updating status...",
                      success: "Status updated successfully",
                      error: (err) => getErrorMessage(err),
                    }
                  )
                })
              }}
            >
              <DropdownMenuRadioItem value="OPEN" disabled={isUpdatePending}>
                Open
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem
                value="IN_PROGRESS"
                disabled={isUpdatePending}
              >
                In Progress
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem
                value="WAITING_FOR_USER"
                disabled={isUpdatePending}
              >
                Waiting for User
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem
                value="RESOLVED"
                disabled={isUpdatePending}
              >
                Resolved
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="CLOSED" disabled={isUpdatePending}>
                Closed
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {/* Priority Updates (Admin only) */}
        {isAdminContext && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Priority</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={row.original.priority}
                onValueChange={(value) => {
                  startUpdateTransition(() => {
                    toast.promise(
                      updateTicket({
                        id: row.original.id,
                        priority: value as any,
                      }),
                      {
                        loading: "Updating priority...",
                        success: "Priority updated successfully",
                        error: (err) => getErrorMessage(err),
                      }
                    )
                  })
                }}
              >
                <DropdownMenuRadioItem value="LOW" disabled={isUpdatePending}>
                  Low
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem
                  value="MEDIUM"
                  disabled={isUpdatePending}
                >
                  Medium
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="HIGH" disabled={isUpdatePending}>
                  High
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem
                  value="CRITICAL"
                  disabled={isUpdatePending}
                >
                  Critical
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}

        {/* Assignment (Admin only) */}
        {isAdminContext && assignableUsers.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Assign to</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={row.original.assignedToId || "unassigned"}
                onValueChange={(value) => {
                  const assignedToId = value === "unassigned" ? null : value
                  startAssignTransition(() => {
                    toast.promise(
                      assignTicket({
                        ticketId: row.original.id,
                        assignedToId,
                      }),
                      {
                        loading: "Updating assignment...",
                        success: "Assignment updated successfully",
                        error: (err) => getErrorMessage(err),
                      }
                    )
                  })
                }}
              >
                <DropdownMenuRadioItem
                  value="unassigned"
                  disabled={isAssignPending}
                >
                  Unassigned
                </DropdownMenuRadioItem>
                {assignableUsers.map((user) => (
                  <DropdownMenuRadioItem
                    key={user.id}
                    value={user.id}
                    disabled={isAssignPending}
                  >
                    {user.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}

        <DropdownMenuSeparator />

        {isAdminContext && (
          <DropdownMenuItem
            onSelect={() => setRowAction({ row, variant: "delete" })}
          >
            Delete
            <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

interface GetTicketTableColumnsProps {
  statusCounts: Record<string, number>
  priorityCounts: Record<string, number>
  assignableUsers?: Array<{ id: string; name: string; email: string }>
  isAdminContext?: boolean
  dashboardPath?: string // e.g., "admin", "seller", "warehouse"
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<TicketWithRelations> | null>
  >
}

export function getTicketTableColumns({
  assignableUsers = [],
  isAdminContext = false,
  dashboardPath = "admin",
  setRowAction,
}: GetTicketTableColumnsProps): ColumnDef<TicketWithRelations>[] {
  const columns: ColumnDef<TicketWithRelations>[] = [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
          className="translate-y-0.5"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          className="translate-y-0.5"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },
    // Ticket ID column
    {
      accessorKey: "id",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Ticket ID" />
      ),
      cell: ({ row }) => {
        const ticketId = row.original.id
        return (
          <Button
            variant="link"
            asChild
            className="h-auto p-0 font-medium text-primary hover:underline"
          >
            <Link
              href={localizeHrefForCurrentPathname(
                `/dashboards/${dashboardPath}/support/tickets/${ticketId}`
              )}
            >
              #{ticketId.slice(-8)}
            </Link>
          </Button>
        )
      },
      enableSorting: true,
      enableHiding: false,
    },
    // Title column
    {
      accessorKey: "title",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Title" />
      ),
      cell: ({ row }) => {
        const title = row.original.title
        const messageCount = row.original._count.messages
        return (
          <div className="max-w-80">
            <div className="font-medium truncate" title={title}>
              {title}
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
              <MessageSquare className="h-3 w-3" />
              <span>{messageCount} messages</span>
            </div>
          </div>
        )
      },
      enableSorting: true,
    },
    // Status column
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => <TicketStatusBadge status={row.original.status} />,
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
      enableSorting: true,
    },
    // Priority column
    {
      id: "priority",
      accessorKey: "priority",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Priority" />
      ),
      cell: ({ row }) => (
        <TicketPriorityBadge priority={row.original.priority} />
      ),
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
      enableSorting: true,
    },
    // Category column
    {
      id: "category",
      accessorKey: "category",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Category" />
      ),
      cell: ({ row }) => (
        <TicketCategoryBadge category={row.original.category} />
      ),
      filterFn: (row, id, value) => {
        return value.includes(row.getValue(id))
      },
      enableSorting: true,
    },
    // Created Date column
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created" />
      ),
      cell: ({ row }) => {
        const date = row.original.createdAt
        return (
          <div className="flex flex-col gap-1">
            <span className="text-sm">{formatRelativeTime(date)}</span>
            <span className="text-xs text-muted-foreground">
              {formatDate(date)}
            </span>
          </div>
        )
      },
      enableSorting: true,
    },
    // Last Updated column
    {
      id: "updatedAt",
      accessorKey: "updatedAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Updated" />
      ),
      cell: ({ row }) => {
        const date = row.original.updatedAt
        return (
          <div className="flex flex-col gap-1">
            <span className="text-sm">{formatRelativeTime(date)}</span>
            <span className="text-xs text-muted-foreground">
              {formatDate(date)}
            </span>
          </div>
        )
      },
      enableSorting: true,
    },
    // Actions column
    {
      id: "actions",
      cell: ({ row }) => (
        <ActionsCell
          row={row}
          isAdminContext={isAdminContext}
          dashboardPath={dashboardPath}
          assignableUsers={assignableUsers}
          setRowAction={setRowAction}
        />
      ),
      size: 30,
    },
  ]

  // Add User column for admin context only
  if (isAdminContext) {
    columns.splice(-2, 0, {
      id: "user",
      accessorFn: (row) => `${row.user.firstName} ${row.user.lastName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="User" />
      ),
      cell: ({ row }) => {
        const { user } = row.original
        return (
          <div className="flex flex-col gap-1">
            <span className="font-medium">
              {user.firstName} {user.lastName}
            </span>
            <span className="text-xs text-muted-foreground">{user.email}</span>
          </div>
        )
      },
      enableSorting: true,
    })

    // Add Assigned To column for admin context
    columns.splice(-2, 0, {
      id: "assignedTo",
      accessorFn: (row) =>
        row.assignedTo
          ? `${row.assignedTo.firstName} ${row.assignedTo.lastName}`
          : "Unassigned",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Assigned To" />
      ),
      cell: ({ row }) => {
        const { assignedTo } = row.original
        return assignedTo ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-green-500" />
              <span className="font-medium">
                {assignedTo.firstName} {assignedTo.lastName}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {assignedTo.email}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-muted-foreground">
            <User className="h-4 w-4" />
            <span>Unassigned</span>
          </div>
        )
      },
      enableSorting: true,
    })
  }

  return columns
}
