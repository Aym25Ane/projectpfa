"use client"

import Link from "next/link"
import { Building2, Edit, Eye, Trash2 } from "lucide-react"

import type { ColumnDef } from "@tanstack/react-table"
import type { DeliveryCompanyWithStats } from "../types"

import { formatDate } from "@/lib/format"
import { localizeHrefForCurrentPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DataTableColumnHeader } from "@/components/ui/data-table/data-table-column-header"

interface DeliveryCompanyColumnsProps {
  onEdit: (company: DeliveryCompanyWithStats) => void
  onDelete: (company: DeliveryCompanyWithStats) => void
}

export function getDeliveryCompanyColumns({
  onEdit,
  onDelete,
}: DeliveryCompanyColumnsProps): ColumnDef<DeliveryCompanyWithStats>[] {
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
          className="translate-y-[2px]"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          className="translate-y-[2px]"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Company" />
      ),
      cell: ({ row }) => {
        const company = row.original
        return (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div className="flex flex-col">
              <span className="font-medium">{company.name}</span>
              <span className="text-sm text-muted-foreground">
                Code: {company.code}
              </span>
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: "isActive",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => {
        const isActive = row.getValue("isActive") as boolean
        return (
          <Badge variant={isActive ? "default" : "secondary"}>
            {isActive ? "Active" : "Inactive"}
          </Badge>
        )
      },
    },
    {
      accessorKey: "_count.deliveryFees",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Cities" />
      ),
      cell: ({ row }) => {
        const count = row.original._count.deliveryFees
        return (
          <Badge variant="outline">
            {count} {count === 1 ? "city" : "cities"}
          </Badge>
        )
      },
    },
    {
      accessorKey: "_count.warehouses",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Warehouses" />
      ),
      cell: ({ row }) => {
        const count = row.original._count.warehouses
        return (
          <Badge variant={count > 0 ? "default" : "secondary"}>
            {count} {count === 1 ? "warehouse" : "warehouses"}
          </Badge>
        )
      },
    },
    {
      accessorKey: "website",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Website" />
      ),
      cell: ({ row }) => {
        const website = row.getValue("website") as string | null
        return website ? (
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-blue-600 hover:underline"
          >
            {new URL(website).hostname}
          </a>
        ) : (
          <span className="text-sm text-muted-foreground">-</span>
        )
      },
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Created" />
      ),
      cell: ({ row }) => {
        const date = row.getValue("createdAt") as Date
        return (
          <div className="flex flex-col">
            <span className="text-sm">
              {formatDate(date, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
        )
      },
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const company = row.original

        return (
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" asChild>
              <Link
                href={localizeHrefForCurrentPathname(
                  `/dashboards/admin/delivery-companies/${company.id}`
                )}
              >
                <Eye className="h-4 w-4" />
                <span className="sr-only">View cities</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onEdit(company)}
              className="h-8 w-8 p-0"
            >
              <Edit className="h-4 w-4" />
              <span className="sr-only">Edit company</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(company)}
              className="h-8 w-8 p-0 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              <span className="sr-only">Delete company</span>
            </Button>
          </div>
        )
      },
    },
  ]
}
