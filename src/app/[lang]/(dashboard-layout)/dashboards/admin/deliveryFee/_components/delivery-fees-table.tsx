"use client"

import * as React from "react"
import { Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type {
  getCityCounts,
  getDeliveryFees,
  getDeliveryTypeCounts,
  getWarehouseCounts,
  getWarehouses,
} from "../_lib/queries"
import type { DeliveryFeeWithRelations } from "../types"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { CreateDeliveryFeeSheet } from "./create-delivery-fee-sheet"
import { DeleteDeliveryFeesDialog } from "./delete-delivery-fee-dialog"
import { DeliveryFeesTableActionBar } from "./delivery-fees-table-action-bar"
import { getDeliveryFeesTableColumns } from "./delivery-fees-table-columns"
import { UpdateDeliveryFeeSheet } from "./update-delivery-fee-sheet"

interface DeliveryFeesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getDeliveryFees>>,
      Awaited<ReturnType<typeof getWarehouseCounts>>,
      Awaited<ReturnType<typeof getCityCounts>>,
      Awaited<ReturnType<typeof getDeliveryTypeCounts>>,
      Awaited<ReturnType<typeof getWarehouses>>,
    ]
  >
}

export function DeliveryFeesTable({ promises }: DeliveryFeesTableProps) {
  const [
    { data, pageCount, total },
    warehouseCounts,
    cityCounts,
    deliveryTypeCounts,
    { warehouses },
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<DeliveryFeeWithRelations> | null>(null)
  const [showCreateDeliveryFeeSheet, setShowCreateDeliveryFeeSheet] =
    React.useState(false)

  // Transform counts to the expected format
  const cityCountsRecord = React.useMemo(() => {
    const record: Record<string, number> = {}
    cityCounts.forEach((item) => {
      record[item.city] = item.count
    })
    return record
  }, [cityCounts])

  const warehouseCountsRecord = React.useMemo(() => {
    const record: Record<string, number> = {}
    warehouseCounts.forEach((item) => {
      if (item.warehouseId === null) {
        record.none = item.count
      } else {
        record[item.warehouseId.toString()] = item.count
      }
    })
    return record
  }, [warehouseCounts])

  // Transform delivery type counts to the expected format
  const deliveryTypeCountsRecord = React.useMemo(() => {
    const record: Record<string, number> = {}
    deliveryTypeCounts.forEach((item) => {
      record[item.deliveryType] = item.count
    })
    return record
  }, [deliveryTypeCounts])

  const columns = React.useMemo(
    () =>
      getDeliveryFeesTableColumns({
        cityCounts: cityCountsRecord,
        warehouseCounts: warehouseCountsRecord,
        deliveryTypeCounts: deliveryTypeCountsRecord,
        setRowAction,
      }),
    [cityCountsRecord, warehouseCountsRecord, deliveryTypeCountsRecord]
  )

  const { table } = useDataTable({
    data: data as DeliveryFeeWithRelations[],
    columns,
    pageCount,
    filteredRowCount: total,
    totalRowCount: total,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "createdAt", desc: true }],
      columnPinning: { right: ["actions"] },
    },
    getRowId: (originalRow) => originalRow.id.toString(),
    shallow: false,
    clearOnDefault: true,
  })

  return (
    <>
      <DataTable
        table={table}
        actionBar={<DeliveryFeesTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <Button
            onClick={() => setShowCreateDeliveryFeeSheet(true)}
            size="sm"
            className="h-8"
          >
            <Plus className="mr-2 size-4" />
            Create Delivery Fee
          </Button>
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>
      <UpdateDeliveryFeeSheet
        open={rowAction?.variant === "update"}
        onOpenChange={() => setRowAction(null)}
        deliveryFee={rowAction?.row.original ?? null}
        warehouses={warehouses}
      />
      <CreateDeliveryFeeSheet
        open={showCreateDeliveryFeeSheet}
        onOpenChange={setShowCreateDeliveryFeeSheet}
        warehouses={warehouses}
      />
      <DeleteDeliveryFeesDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        deliveryFees={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
    </>
  )
}
