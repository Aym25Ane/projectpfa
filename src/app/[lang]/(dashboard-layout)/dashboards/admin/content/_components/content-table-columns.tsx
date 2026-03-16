"use client"

import * as React from "react"
import {
  CalendarIcon,
  Ellipsis,
  FileText,
  GraduationCap,
  Megaphone,
  Pin,
  PinOff,
  Video,
} from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type { ContentWithAuthor } from "../types"

import { formatDate } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"

const contentTypeIcons = {
  ANNOUNCEMENT: Megaphone,
  EDUCATIONAL_POST: GraduationCap,
  VIDEO_TUTORIAL: Video,
}

const contentTypeLabels = {
  ANNOUNCEMENT: "Announcement",
  EDUCATIONAL_POST: "Educational",
  VIDEO_TUTORIAL: "Video",
}

const contentStatusVariants = {
  DRAFT: "outline" as const,
  PUBLISHED: "secondary" as const,
}

interface GetContentTableColumnsProps {
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<ContentWithAuthor> | null>
  >
}

export function getContentTableColumns({
  setRowAction,
}: GetContentTableColumnsProps): ColumnDef<ContentWithAuthor>[] {
  return [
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
    {
      id: "search",
      accessorFn: (row) => `${row.title} ${row.summary ?? ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Title" />
      ),
      cell: ({ row }) => {
        const TypeIcon =
          contentTypeIcons[
            row.original.type as keyof typeof contentTypeIcons
          ] ?? FileText

        return (
          <div className="flex items-start gap-2">
            <TypeIcon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <span className="font-medium">{row.original.title}</span>
                {row.original.isPinned && (
                  <Pin className="h-3 w-3 text-amber-500" />
                )}
              </div>
              {row.original.summary && (
                <span className="line-clamp-1 text-sm text-muted-foreground">
                  {row.original.summary}
                </span>
              )}
            </div>
          </div>
        )
      },
      meta: {
        label: "Title",
        placeholder: "Search content...",
        variant: "text",
        icon: FileText,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "title",
      accessorKey: "title",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Title" />
      ),
      cell: ({ row }) => (
        <span className="max-w-48 truncate font-medium">
          {row.getValue("title")}
        </span>
      ),
      enableColumnFilter: false,
      enableHiding: true,
      enableSorting: true,
    },
    {
      id: "type",
      accessorKey: "type",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Type" />
      ),
      cell: ({ row }) => {
        const type = row.original.type as keyof typeof contentTypeLabels
        const TypeIcon = contentTypeIcons[type] ?? FileText
        const label = contentTypeLabels[type] ?? type

        return (
          <Badge variant="secondary" className="gap-1">
            <TypeIcon className="h-3 w-3" />
            {label}
          </Badge>
        )
      },
      meta: {
        label: "Type",
        variant: "multiSelect",
        options: [
          {
            label: "Announcement",
            value: "ANNOUNCEMENT",
            icon: Megaphone,
          },
          {
            label: "Educational",
            value: "EDUCATIONAL_POST",
            icon: GraduationCap,
          },
          {
            label: "Video",
            value: "VIDEO_TUTORIAL",
            icon: Video,
          },
        ],
        icon: FileText,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "status",
      accessorKey: "status",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const status = row.original.status as keyof typeof contentStatusVariants
        const variant = contentStatusVariants[status] ?? "outline"

        return (
          <Badge variant={variant}>
            {status === "PUBLISHED" ? "Published" : "Draft"}
          </Badge>
        )
      },
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: [
          {
            label: "Draft",
            value: "DRAFT",
          },
          {
            label: "Published",
            value: "PUBLISHED",
          },
        ],
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "isPinned",
      accessorKey: "isPinned",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Pinned" />
      ),
      cell: ({ row }) => {
        return row.original.isPinned ? (
          <Badge variant="secondary" className="gap-1">
            <Pin className="h-3 w-3" />
            Pinned
          </Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        )
      },
      meta: {
        label: "Pinned",
        variant: "multiSelect",
        options: [
          {
            label: "Pinned",
            value: "true",
            icon: Pin,
          },
          {
            label: "Not Pinned",
            value: "false",
            icon: PinOff,
          },
        ],
        icon: Pin,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "author",
      accessorFn: (row) => `${row.author.firstName} ${row.author.lastName}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Author" />
      ),
      cell: ({ row }) => {
        const author = row.original.author
        return (
          <span className="text-sm">
            {author.firstName} {author.lastName}
          </span>
        )
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "readCount",
      accessorFn: (row) => row._count.readReceipts,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Reads" />
      ),
      cell: ({ row }) => {
        return (
          <span className="text-sm text-muted-foreground">
            {row.original._count.readReceipts}
          </span>
        )
      },
      enableColumnFilter: false,
      enableSorting: false,
    },
    {
      id: "createdAt",
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created At" />
      ),
      cell: ({ cell }) => formatDate(cell.getValue<Date>()),
      meta: {
        label: "Created At",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableColumnFilter: true,
    },
    {
      id: "actions",
      cell: function Cell({ row }) {
        return (
          <DropdownMenu modal={false}>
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
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setTimeout(() => {
                    setRowAction({ row, variant: "update" })
                  }, 0)
                }}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault()
                  setTimeout(() => {
                    setRowAction({ row, variant: "delete" })
                  }, 0)
                }}
              >
                Delete
                <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 30,
    },
  ]
}
