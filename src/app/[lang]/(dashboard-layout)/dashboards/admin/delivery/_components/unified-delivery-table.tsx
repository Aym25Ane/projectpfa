"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"
import type { DeliveryCategory } from "../_lib/status-categories"
import type { UnifiedDelivery } from "../_lib/unified-queries"

import { useDataTable } from "@/hooks/use-data-table"
import { useDebouncedCallback } from "@/hooks/use-debounced-callback"
import { Input } from "@/components/ui/input"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { AssignPersonnelDialog } from "./assign-personnel-dialog"
import { UnifiedDeliveryActionBar } from "./unified-delivery-action-bar"
import { getUnifiedDeliveryColumns } from "./unified-delivery-columns"

interface UnifiedRowAction {
  row: UnifiedDelivery
  type: "update-status" | "view" | "assign"
}

interface UnifiedDeliveryTableProps {
  promises: Promise<
    [
      {
        data: UnifiedDelivery[]
        total: number
        page: number
        pageSize: number
        totalPages: number
      },
      Record<string, number>, // status counts
      { internal: number; external: number; total: number }, // type counts
      Array<{ id: number; name: string; code: string }>, // companies
      Array<{ id: number; name: string; city: string | null }>, // warehouses
    ]
  >
  /** Optional dictionary for i18n */
  dictionary?: {
    table?: { searchPlaceholder?: string }
    columns?: Record<string, string>
    types?: Record<string, string>
    cells?: Record<string, string>
    actionBar?: Record<string, string>
  }
  /** Optional category for filtered views */
  category?: DeliveryCategory
  categoryStatuses?: InternalDeliveryStatus[]
  orderBasePath?: string
  allowRowActions?: boolean
}

export function UnifiedDeliveryTable({
  promises,
  category: _category,
  categoryStatuses,
  orderBasePath,
  allowRowActions = true,
  dictionary,
}: UnifiedDeliveryTableProps) {
  const [
    { data, totalPages },
    statusCounts,
    typeCounts,
    companies,
    warehouses,
  ] = React.use(promises)

  const [rowAction, setRowAction] = React.useState<UnifiedRowAction | null>(
    null
  )

  // Filter status counts to only include category statuses
  const filteredStatusCounts = categoryStatuses
    ? Object.fromEntries(
        Object.entries(statusCounts).filter(([status]) =>
          categoryStatuses.includes(status as InternalDeliveryStatus)
        )
      )
    : statusCounts

  const columns = React.useMemo(
    () =>
      getUnifiedDeliveryColumns({
        statusCounts: filteredStatusCounts,
        typeCounts,
        companies,
        warehouses,
        setRowAction: allowRowActions ? setRowAction : undefined,
        categoryStatuses,
        orderBasePath,
        dictionary,
      }),
    [
      filteredStatusCounts,
      typeCounts,
      companies,
      warehouses,
      categoryStatuses,
      orderBasePath,
      allowRowActions,
      dictionary,
    ]
  )

  const { table } = useDataTable({
    data,
    columns,
    pageCount: totalPages,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
      columnVisibility: {
        warehouseId: false, // Hidden by default
        companyId: false, // Hidden by default
      },
      pagination: { pageIndex: 0, pageSize: 20 },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  // Unified search handling
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [searchValue, setSearchValue] = React.useState(
    searchParams.get("search") ?? ""
  )

  const debouncedSearch = useDebouncedCallback((value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value) {
      params.set("search", value)
      params.delete("page") // Reset to first page on search
    } else {
      params.delete("search")
    }
    router.push(`${pathname}?${params.toString()}`)
  }, 300)

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchValue(value)
    debouncedSearch(value)
  }

  return (
    <>
      <DataTable
        table={table}
        actionBar={
          <UnifiedDeliveryActionBar
            table={table}
            dictionary={dictionary?.actionBar}
          />
        }
      >
        <DataTableToolbar table={table}>
          {/* Unified Search Input */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={
                dictionary?.table?.searchPlaceholder ??
                "Search delivery #, order #, customer..."
              }
              value={searchValue}
              onChange={handleSearchChange}
              className="h-9 w-[200px] pl-8 lg:w-[280px]"
            />
          </div>
        </DataTableToolbar>
      </DataTable>

      {allowRowActions && (
        <AssignPersonnelDialog
          delivery={rowAction?.type === "assign" ? rowAction.row : null}
          open={rowAction?.type === "assign"}
          onOpenChange={(open) => {
            if (!open) setRowAction(null)
          }}
        />
      )}
    </>
  )
}
