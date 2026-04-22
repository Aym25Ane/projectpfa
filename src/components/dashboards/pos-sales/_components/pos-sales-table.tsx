"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { FileSpreadsheet } from "lucide-react"

import type {
  getPOSSalePaymentMethodCounts,
  getPOSSaleStatusCounts,
  getPOSSaleWarehouseCounts,
  getPOSSales,
} from "../_lib/queries"
import type {
  POSSaleRowAction,
  POSSaleWithRelations,
} from "./pos-sales-table-columns"

import { useDataTable } from "@/hooks/use-data-table"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table/data-table"
import { DataTableSortList } from "@/components/data-table/data-table-sort-list"
import { DataTableToolbar } from "@/components/data-table/data-table-toolbar"
import { POSSaleDetailDialog } from "./pos-sale-detail-dialog"
import { getPOSSalesTableColumns } from "./pos-sales-table-columns"
import { ProductSalesReportDialog } from "./product-sales-report-dialog"
import { ReturnSaleDialog } from "./return-sale-dialog"

interface POSSalesTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<typeof getPOSSales>>,
      Awaited<ReturnType<typeof getPOSSaleStatusCounts>>,
      Awaited<ReturnType<typeof getPOSSalePaymentMethodCounts>>,
      Awaited<ReturnType<typeof getPOSSaleWarehouseCounts>>,
    ]
  >
  warehouseId?: number
  warehouseName?: string
  locale: string
  dictionary: {
    reportButton: {
      label: string
      disabledTooltip: string
      title: string
    }
    columns: {
      ariaSelectAll: string
      ariaSelectRow: string
      saleNumber: string
      customer: string
      searchCustomerPlaceholder: string
      walkIn: string
      walkInCustomer: string
      items: string
      cashier: string
      total: string
      payment: string
      paymentMethod: string
      status: string
      loyalty: string
      date: string
      notes: string
      pointsSuffix: string
      openMenu: string
      actions: {
        details: string
        print: string
        markPaid: string
        returnSale: string
        delete: string
      }
      statusLabels: {
        completed: string
        returned: string
      }
      paymentLabels: {
        cash: string
        card: string
        bankTransfer: string
        mobilePayment: string
        loan: string
        loanPaid: string
        loanUnpaid: string
      }
      toasts: {
        printWindowError: string
        loanMarkedPaid: string
        markLoanPaidError: string
      }
    }
    returnDialog: {
      title: string
      description: string
      saleNumber: string
      totalAmount: string
      customer: string
      itemsToReturn: string
      warningTitle: string
      warningDescription: string
      cancel: string
      confirm: string
      successToast: string
    }
    detailDialog: Record<string, string>
    productReportDialog: Record<string, string>
  }
}

export function POSSalesTable({
  promises,
  warehouseId,
  warehouseName,
  locale,
  dictionary,
}: POSSalesTableProps) {
  const searchParams = useSearchParams()
  const [
    { data, pageCount, total },
    statusCounts,
    paymentMethodCounts,
    warehouseCounts,
  ] = React.use(promises)

  const [rowAction, setRowAction] = React.useState<POSSaleRowAction | null>(
    null
  )
  const [reportDialogOpen, setReportDialogOpen] = React.useState(false)

  // Parse date range from URL search params
  const dateRange = React.useMemo(() => {
    const createdAt = searchParams.get("createdAt")
    if (!createdAt) {
      return { from: undefined, to: undefined }
    }

    const dates = createdAt.split(",").map((d) => d.trim())
    const from = dates[0] ? new Date(parseInt(dates[0])) : undefined
    const to = dates[1] ? new Date(parseInt(dates[1])) : undefined

    return {
      from: from && !isNaN(from.getTime()) ? from : undefined,
      to: to && !isNaN(to.getTime()) ? to : undefined,
    }
  }, [searchParams])

  const columns = React.useMemo(
    () =>
      getPOSSalesTableColumns({
        statusCounts,
        paymentMethodCounts,
        warehouseCounts,
        setRowAction,
        labels: dictionary.columns,
        locale,
      }),
    [
      statusCounts,
      paymentMethodCounts,
      warehouseCounts,
      dictionary.columns,
      locale,
    ]
  )

  const { table } = useDataTable({
    data: data as POSSaleWithRelations[],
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
      <DataTable table={table}>
        <DataTableToolbar table={table}>
          {warehouseId && warehouseName && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReportDialogOpen(true)}
              disabled={!dateRange.from || !dateRange.to}
              title={
                !dateRange.from || !dateRange.to
                  ? dictionary.reportButton.disabledTooltip
                  : dictionary.reportButton.title
              }
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              {dictionary.reportButton.label}
            </Button>
          )}
          <DataTableSortList table={table} align="end" />
        </DataTableToolbar>
      </DataTable>

      <ReturnSaleDialog
        open={rowAction?.variant === "return"}
        onOpenChange={() => setRowAction(null)}
        sale={rowAction?.row.original ?? null}
        dictionary={dictionary.returnDialog}
      />

      <POSSaleDetailDialog
        open={rowAction?.variant === "view"}
        onOpenChange={() => setRowAction(null)}
        sale={rowAction?.row.original ?? null}
        locale={locale}
        dictionary={dictionary.detailDialog}
      />

      {warehouseId && warehouseName && (
        <ProductSalesReportDialog
          open={reportDialogOpen}
          onOpenChange={setReportDialogOpen}
          warehouseId={warehouseId}
          warehouseName={warehouseName}
          dateRange={dateRange}
          locale={locale}
          dictionary={dictionary.productReportDialog}
        />
      )}
    </>
  )
}
