"use client"

import * as React from "react"
import { CalendarIcon, Ellipsis, Link2, MapPin } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import type {
  CompanyCityMappingProviderCounts,
  CompanyCityMappingRow,
} from "../_lib/queries"

import { formatDate } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header"
import { InlineCityMappingCombobox } from "./inline-city-mapping-combobox"

interface GetCompanyCityMappingsTableColumnsProps {
  companyId: number
  statusCounts: Record<string, number>
  providerCounts: CompanyCityMappingProviderCounts
  setRowAction: React.Dispatch<
    React.SetStateAction<DataTableRowAction<CompanyCityMappingRow> | null>
  >
}

export function getCompanyCityMappingsTableColumns({
  companyId,
  statusCounts,
  providerCounts,
  setRowAction,
}: GetCompanyCityMappingsTableColumnsProps): ColumnDef<CompanyCityMappingRow>[] {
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
      accessorFn: (row) =>
        `${row.cityName ?? ""} ${row.normalizedName ?? ""} ${row.externalName ?? ""} ${row.externalCityId ?? ""}`,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="City" />
      ),
      cell: ({ row }) => {
        const fallbackExternalName = row.original.externalName?.trim()
        const fallbackExternalId = row.original.externalCityId?.trim()
        const fallbackLabel = fallbackExternalName
          ? fallbackExternalName
          : fallbackExternalId
            ? `External #${fallbackExternalId}`
            : "Unmapped external city"

        return (
          <InlineCityMappingCombobox
            companyId={companyId}
            mappingId={row.original.id}
            currentCityId={row.original.cityId}
            currentCityName={row.original.cityName ?? fallbackLabel}
            currentNormalizedName={
              row.original.normalizedName ?? "No canonical city selected"
            }
          />
        )
      },
      meta: {
        label: "City",
        placeholder: "Search cities...",
        variant: "text",
        icon: MapPin,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "externalCityId",
      accessorKey: "externalCityId",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="External ID" />
      ),
      cell: ({ row }) => (
        <span className="font-mono text-xs">
          {row.original.externalCityId ?? "-"}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: "externalName",
      accessorKey: "externalName",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="External Name" />
      ),
      cell: ({ row }) => <span>{row.original.externalName ?? "-"}</span>,
      enableSorting: true,
    },
    {
      id: "isActive",
      accessorKey: "isActive",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Status" />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? "default" : "secondary"}>
          {row.original.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
      meta: {
        label: "Status",
        variant: "multiSelect",
        options: [
          {
            label: "Active",
            value: "true",
            count: statusCounts.true || 0,
            icon: Link2,
          },
          {
            label: "Inactive",
            value: "false",
            count: statusCounts.false || 0,
            icon: Link2,
          },
        ],
        icon: Link2,
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: "mappingStatus",
      accessorFn: (row) => (row.isCanonicalMapped ? "mapped" : "unmapped"),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Canonical Mapping" />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.isCanonicalMapped ? "default" : "outline"}>
          {row.original.isCanonicalMapped ? "Mapped" : "Unmapped"}
        </Badge>
      ),
      meta: {
        label: "Canonical Mapping",
        variant: "multiSelect",
        options: [
          {
            label: "Mapped",
            value: "mapped",
            count: providerCounts.mapped,
            icon: Link2,
          },
          {
            label: "Unmapped",
            value: "unmapped",
            count: providerCounts.unmapped,
            icon: Link2,
          },
        ],
        icon: Link2,
      },
      enableColumnFilter: true,
      enableSorting: false,
    },
    {
      id: "lastSyncedAt",
      accessorKey: "lastSyncedAt",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Last Synced" />
      ),
      cell: ({ row }) =>
        row.original.lastSyncedAt ? (
          <span>{formatDate(row.original.lastSyncedAt)}</span>
        ) : (
          <span className="text-muted-foreground">Never</span>
        ),
      meta: {
        label: "Last Synced",
        variant: "dateRange",
        icon: CalendarIcon,
      },
      enableSorting: true,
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
                Edit Mapping
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 30,
    },
  ]
}
