"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

import type { InternalDeliveryStatus } from "@prisma/client"
import type { DeliveryOrderWithRelations } from "../_lib/queries"
import type { DeliveryCategory } from "../_lib/status-categories"
import type { DeliveryOrderRow } from "./delivery-table-columns"

import { useDataTable } from "@/hooks/use-data-table"
import { useDebouncedCallback } from "@/hooks/use-debounced-callback"
import { useDashboardDeliveryI18n } from "@/components/delivery/dashboard-delivery-i18n-provider"
import { Input } from "@/components/ui/input"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { DeliveryListActionBar } from "./delivery-list-action-bar"
import { getDeliveryTableColumns } from "./delivery-table-columns"
import { UpdateStatusDialog } from "./update-status-dialog"

// Custom row action type for delivery list
interface DeliveryRowAction {
  row: DeliveryOrderRow
  type: "update-status" | "view"
}

interface DeliveryListTableProps {
  promises: Promise<
    [
      {
        data: DeliveryOrderWithRelations[]
        total: number
        page: number
        pageSize: number
        totalPages: number
      },
      Record<string, number>, // status counts
      Array<{ id: number; name: string; code: string }>, // companies
      Array<{ id: number; name: string; city: string | null }>, // warehouses
    ]
  >
  /** Optional category for filtered views (prefixed to avoid unused var warning) */
  _category?: DeliveryCategory
  /** Statuses available in this category (for filter options) */
  categoryStatuses?: InternalDeliveryStatus[]
  dictionary?: Record<string, any>
}

export function DeliveryListTable({
  promises,
  _category,
  categoryStatuses,
  dictionary,
}: DeliveryListTableProps) {
  const { locale, dictionary: deliveryDictionary } = useDashboardDeliveryI18n()
  const [{ data, totalPages }, statusCounts, companies, warehouses] =
    React.use(promises)

  const [rowAction, setRowAction] = React.useState<DeliveryRowAction | null>(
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
      getDeliveryTableColumns({
        statusCounts: filteredStatusCounts,
        companies,
        warehouses,
        setRowAction,
        categoryStatuses,
        locale,
        deliveryDictionary,
        dictionary,
      }),
    [
      filteredStatusCounts,
      companies,
      warehouses,
      categoryStatuses,
      locale,
      deliveryDictionary,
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
        warehouse: false, // Hidden by default
        statusHistory: false, // Hidden by default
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
        actionBar={<DeliveryListActionBar table={table} dictionary={dictionary} />}
      >
        <DataTableToolbar table={table}>
          {/* Unified Search Input */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={
                dictionary?.table?.searchPlaceholder ??
                "Search tracking, name, phone..."
              }
              value={searchValue}
              onChange={handleSearchChange}
              className="h-9 w-[200px] pl-8 lg:w-[280px]"
            />
          </div>
        </DataTableToolbar>
      </DataTable>

      {rowAction?.type === "update-status" && rowAction.row && (
        <UpdateStatusDialog
          open={true}
          onOpenChange={() => setRowAction(null)}
          deliveryOrder={rowAction.row}
          dictionary={dictionary?.updateStatusDialog}
        />
      )}
    </>
  )
}
