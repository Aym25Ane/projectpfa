"use client"

import * as React from "react"
import { DollarSign, Plus } from "lucide-react"

import type { DataTableRowAction } from "@/types/data-table"
import type { DeliveryFeeWithRelations } from "../../../deliveryFee/types"
import type {
  getDeliveryFeesForCompany,
  getDeliveryTypeCounts,
  getWarehouseCounts,
  getWarehouses,
} from "../_lib/queries"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { CreateDeliveryFeeSheet } from "../../../deliveryFee/_components/create-delivery-fee-sheet"
import { DeleteDeliveryFeesDialog } from "../../../deliveryFee/_components/delete-delivery-fee-dialog"
import { UpdateDeliveryFeeSheet } from "../../../deliveryFee/_components/update-delivery-fee-sheet"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { BulkPricingUpdateDialog } from "./bulk-pricing-update-dialog"
import { CompanyDeliveryFeesTableActionBar } from "./company-delivery-fees-table-action-bar"
import { getCompanyDeliveryFeesTableColumns } from "./company-delivery-fees-table-columns"

interface CompanyDeliveryFeesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getDeliveryFeesForCompany>>,
      Awaited<ReturnType<typeof getWarehouseCounts>>,
      Awaited<ReturnType<typeof getDeliveryTypeCounts>>,
      Awaited<ReturnType<typeof getWarehouses>>,
    ]
  >
  companyId: number
}

export function CompanyDeliveryFeesTable({
  promises,
  companyId,
}: CompanyDeliveryFeesTableProps) {
  const [
    { data, pageCount, total },
    warehouseCounts,
    deliveryTypeCounts,
    { warehouses },
  ] = React.use(promises)

  const [rowAction, setRowAction] =
    React.useState<DataTableRowAction<DeliveryFeeWithRelations> | null>(null)
  const [showCreateSheet, setShowCreateSheet] = React.useState(false)
  const [showBulkPricingDialog, setShowBulkPricingDialog] =
    React.useState(false)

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

  const deliveryTypeCountsRecord = React.useMemo(() => {
    const record: Record<string, number> = {}
    deliveryTypeCounts.forEach((item) => {
      record[item.deliveryType] = item.count
    })
    return record
  }, [deliveryTypeCounts])

  const columns = React.useMemo(
    () =>
      getCompanyDeliveryFeesTableColumns({
        warehouseCounts: warehouseCountsRecord,
        deliveryTypeCounts: deliveryTypeCountsRecord,
        setRowAction,
      }),
    [warehouseCountsRecord, deliveryTypeCountsRecord]
  )

  const { table } = useDataTable({
    data: data as DeliveryFeeWithRelations[],
    columns,
    pageCount,
    filteredRowCount: total,
    totalRowCount: total,
    enableAdvancedFilter: false,
    initialState: {
      sorting: [{ id: "city", desc: false }],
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
        actionBar={<CompanyDeliveryFeesTableActionBar table={table} />}
      >
        <DataTableToolbar table={table}>
          <Button
            onClick={() => setShowBulkPricingDialog(true)}
            size="sm"
            variant="outline"
            className="h-8"
          >
            <DollarSign className="mr-2 size-4" />
            Update All Pricing
          </Button>
          <Button
            onClick={() => setShowCreateSheet(true)}
            size="sm"
            className="h-8"
          >
            <Plus className="mr-2 size-4" />
            Add City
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
        open={showCreateSheet}
        onOpenChange={setShowCreateSheet}
        warehouses={warehouses}
      />
      <DeleteDeliveryFeesDialog
        open={rowAction?.variant === "delete"}
        onOpenChange={() => setRowAction(null)}
        deliveryFees={rowAction?.row.original ? [rowAction?.row.original] : []}
        showTrigger={false}
        onSuccess={() => rowAction?.row.toggleSelected(false)}
      />
      <BulkPricingUpdateDialog
        open={showBulkPricingDialog}
        onOpenChange={setShowBulkPricingDialog}
        companyId={companyId}
        totalCount={total}
      />
    </>
  )
}
