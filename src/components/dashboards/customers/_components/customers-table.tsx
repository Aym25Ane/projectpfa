"use client"

import * as React from "react"

import type { getCustomerFilterCounts, getCustomers } from "../_lib/queries"
import type { CustomerRowAction, CustomerTableConfig } from "../_lib/types"

import { useDataTable } from "@/hooks/use-data-table"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { BlacklistCustomerDialog } from "./blacklist-customer-dialog"
import { CreateLoyaltyCardDialog } from "./create-loyalty-card-dialog"
import { CustomerDetailSheet } from "./customer-detail-sheet"
import { getCustomersTableColumns } from "./customers-table-columns"
import { DeleteCustomerDialog } from "./delete-customer-dialog"
import { UnblacklistCustomerDialog } from "./unblacklist-customer-dialog"

interface CustomersTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getCustomers>>,
      Awaited<ReturnType<typeof getCustomerFilterCounts>>,
    ]
  >
  config: CustomerTableConfig
}

export function CustomersTable({ promises, config }: CustomersTableProps) {
  const [{ data, pageCount, total }, filterCounts] = React.use(promises)

  const [rowAction, setRowAction] = React.useState<CustomerRowAction | null>(
    null
  )

  const columns = React.useMemo(
    () =>
      getCustomersTableColumns({
        filterCounts,
        setRowAction,
        config,
      }),
    [filterCounts, config]
  )

  const { table } = useDataTable({
    data,
    columns,
    pageCount,
    filteredRowCount: total,
    totalRowCount: total,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
      columnVisibility: {
        phone: false, // Hidden by default since it's shown in search column
        name: false, // Hidden by default since it's shown in search column
      },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable table={table}>
        <DataTableToolbar table={table}>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>

      {/* Customer Detail Sheet */}
      <CustomerDetailSheet
        customer={rowAction?.variant === "view" ? rowAction.row : null}
        context={config.context}
        warehouseId={config.filterByWarehouse}
        open={rowAction?.variant === "view"}
        onOpenChange={(open) => {
          if (!open) setRowAction(null)
        }}
      />

      {/* Blacklist Dialog */}
      <BlacklistCustomerDialog
        customer={rowAction?.variant === "blacklist" ? rowAction.row : null}
        open={rowAction?.variant === "blacklist"}
        onOpenChange={(open) => {
          if (!open) setRowAction(null)
        }}
      />

      {/* Unblacklist Dialog */}
      <UnblacklistCustomerDialog
        customer={rowAction?.variant === "unblacklist" ? rowAction.row : null}
        open={rowAction?.variant === "unblacklist"}
        onOpenChange={(open) => {
          if (!open) setRowAction(null)
        }}
      />

      {/* Create Loyalty Card Dialog */}
      <CreateLoyaltyCardDialog
        customer={rowAction?.variant === "loyalty" ? rowAction.row : null}
        open={rowAction?.variant === "loyalty"}
        onOpenChange={(open) => {
          if (!open) setRowAction(null)
        }}
      />

      {/* Delete Dialog */}
      <DeleteCustomerDialog
        customer={rowAction?.variant === "delete" ? rowAction.row : null}
        open={rowAction?.variant === "delete"}
        onOpenChange={(open) => {
          if (!open) setRowAction(null)
        }}
      />
    </>
  )
}
