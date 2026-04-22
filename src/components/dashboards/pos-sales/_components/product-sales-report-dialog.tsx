"use client"

import * as React from "react"
import { toast } from "sonner"
import { Download, FileSpreadsheet, Loader2, Printer } from "lucide-react"

import type { ProductSalesReport } from "../_lib/types"

import { formatCurrency } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { generateProductSalesReport } from "../_lib/actions"

interface ProductSalesReportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  warehouseId: number
  warehouseName: string
  dateRange: {
    from: Date | undefined
    to: Date | undefined
  }
  locale: string
  dictionary: Record<string, string>
}

export function ProductSalesReportDialog({
  open,
  onOpenChange,
  warehouseId,
  warehouseName,
  dateRange,
  locale,
  dictionary,
}: ProductSalesReportDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [report, setReport] = React.useState<ProductSalesReport | null>(null)

  // Fetch report when dialog opens
  const fetchReport = React.useCallback(async () => {
    if (!dateRange.from || !dateRange.to) {
      toast.error(dictionary.selectPeriodError)
      return
    }

    setIsLoading(true)
    try {
      const result = await generateProductSalesReport(
        warehouseId,
        dateRange.from,
        dateRange.to
      )

      if (result.success && result.data) {
        setReport(result.data as ProductSalesReport)
      } else {
        toast.error(result.error || dictionary.generateReportError)
      }
    } catch {
      toast.error(dictionary.genericError)
    } finally {
      setIsLoading(false)
    }
  }, [warehouseId, dateRange.from, dateRange.to])

  React.useEffect(() => {
    if (open && dateRange.from && dateRange.to) {
      fetchReport()
    }
  }, [open, dateRange.from, dateRange.to, fetchReport])

  const handleExportCSV = () => {
    if (!report) return

    // CSV headers (simplified - no variant)
    const headers = [
      dictionary.product,
      dictionary.qty,
      dictionary.unitPrice,
      dictionary.amount,
      dictionary.margin,
    ]

    // CSV rows
    const rows = report.items.map((item) => [
      item.productName,
      item.quantity.toString(),
      item.unitPrice.toFixed(2),
      item.totalAmount.toFixed(2),
      item.margin.toFixed(2),
    ])

    // Add summary row
    rows.push([
      dictionary.total,
      report.summary.totalQuantity.toString(),
      "",
      report.summary.totalAmount.toFixed(2),
      report.summary.totalMargin.toFixed(2),
    ])

    // Create CSV content
    const csvContent = [
      // Report header info
      `${dictionary.reportTitle} - ${warehouseName}`,
      `${dictionary.period}: ${formatDate(report.dateRange.from, locale)} - ${formatDate(report.dateRange.to, locale)}`,
      `${dictionary.generatedOn}: ${formatDateTime(report.generatedAt, locale)}`,
      "",
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n")

    // Download
    const blob = new Blob(["\ufeff" + csvContent], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${dictionary.filePrefix}-${warehouseName}-${formatDateForFile(report.dateRange.from)}-${formatDateForFile(report.dateRange.to)}.csv`
    link.click()
    URL.revokeObjectURL(url)

    toast.success(dictionary.exportCsvSuccess)
  }

  const handlePrint = () => {
    if (!report) return

    const html = generateThermalReceiptHTML(
      report,
      warehouseName,
      dictionary,
      locale
    )

    const printWindow = window.open("", "_blank", "width=400,height=600")
    if (!printWindow) {
      toast.error(dictionary.printWindowError)
      return
    }

    printWindow.document.write(html)
    printWindow.document.close()

    // Wait for content to load before printing
    printWindow.onload = () => {
      printWindow.focus()
      printWindow.print()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{dictionary.reportTitle}</DialogTitle>
          <DialogDescription>
            {warehouseName} •{" "}
            {dateRange.from && dateRange.to
              ? `${formatDate(dateRange.from, locale)} - ${formatDate(dateRange.to, locale)}`
              : dictionary.selectPeriodHint}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : report ? (
          <>
            {/* Action buttons */}
            <div className="flex items-center gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={handleExportCSV}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                {dictionary.exportCsv}
              </Button>
              <Button variant="outline" size="sm" onClick={handlePrint}>
                <Printer className="mr-2 h-4 w-4" />
                {dictionary.print}
              </Button>
            </div>

            {/* Report table */}
            <div className="flex-1 overflow-auto border rounded-md">
              <Table className="[&_th]:border [&_td]:border">
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-bold">
                      {dictionary.product}
                    </TableHead>
                    <TableHead className="text-right font-bold">
                      {dictionary.qty}
                    </TableHead>
                    <TableHead className="text-right font-bold">
                      {dictionary.unitPrice}
                    </TableHead>
                    <TableHead className="text-right font-bold">
                      {dictionary.amount}
                    </TableHead>
                    <TableHead className="text-right font-bold">
                      {dictionary.margin}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.items.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="text-center text-muted-foreground py-8"
                      >
                        {dictionary.noSalesForPeriod}
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.items.map((item, index) => (
                      <TableRow
                        key={`${item.productId}-${item.unitPrice}-${index}`}
                      >
                        <TableCell className="font-medium">
                          {item.productName}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.quantity}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(item.unitPrice)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(item.totalAmount)}
                        </TableCell>
                        <TableCell
                          className={`text-right font-medium ${item.margin >= 0 ? "text-green-600" : "text-red-600"}`}
                        >
                          {formatCurrency(item.margin)}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
                {report.items.length > 0 && (
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-bold">
                        {dictionary.total}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        {report.summary.totalQuantity}
                      </TableCell>
                      <TableCell />
                      <TableCell className="text-right font-bold">
                        {formatCurrency(report.summary.totalAmount)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-bold ${report.summary.totalMargin >= 0 ? "text-green-600" : "text-red-600"}`}
                      >
                        {formatCurrency(report.summary.totalMargin)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Download className="h-12 w-12 mb-4" />
            <p>{dictionary.selectPeriodHint}</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Generate thermal receipt HTML (80mm paper) like stock report
function generateThermalReceiptHTML(
  report: ProductSalesReport,
  warehouseName: string,
  dictionary: Record<string, string>,
  locale: string
): string {
  const rows = report.items
    .map(
      (item) => `
    <tr>
      <td class="product-cell">
        <div class="product-name">${escapeHTML(item.productName)}</div>
      </td>
      <td class="qty-cell">${item.quantity}</td>
      <td class="price-cell">${formatPrice(item.unitPrice)}</td>
      <td class="price-cell">${formatPrice(item.totalAmount)}</td>
      <td class="price-cell ${item.margin >= 0 ? "positive" : "negative"}">${formatPrice(item.margin)}</td>
    </tr>
  `
    )
    .join("")

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHTML(dictionary.reportTitle)} - ${escapeHTML(warehouseName)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 2mm;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Courier New', monospace;
      font-size: 11px;
      line-height: 1.4;
      width: 76mm;
      max-width: 76mm;
      font-weight: bold;
    }

    .header {
      text-align: center;
      padding-bottom: 6px;
      border-bottom: 2px solid #000;
      margin-bottom: 6px;
    }

    .header h1 {
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 4px;
    }

    .header .warehouse {
      font-size: 13px;
      font-weight: bold;
    }

    .header .date-range {
      font-size: 11px;
      margin-top: 4px;
      font-weight: bold;
    }

    .header .date {
      font-size: 10px;
      color: #333;
      font-weight: normal;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10px;
    }

    thead {
      border-bottom: 2px solid #000;
    }

    th {
      font-weight: bold;
      text-align: left;
      padding: 4px 2px;
      font-size: 10px;
      border: 1px solid #000;
      background-color: #f0f0f0;
    }

    td {
      padding: 3px 2px;
      vertical-align: top;
      border: 1px solid #000;
      font-weight: bold;
    }

    .product-cell {
      max-width: 28mm;
      overflow: hidden;
    }

    .product-name {
      font-weight: bold;
      font-size: 10px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .qty-cell,
    .price-cell {
      text-align: right;
      font-size: 10px;
      font-weight: bold;
    }

    .positive {
      color: #000;
    }

    .negative {
      color: #c00;
    }

    .totals {
      border-top: 2px solid #000;
      margin-top: 6px;
      padding-top: 6px;
    }

    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      font-weight: bold;
      padding: 3px 0;
    }

    .footer {
      margin-top: 10px;
      padding-top: 6px;
      border-top: 2px solid #000;
      text-align: center;
      font-size: 10px;
      color: #333;
    }

    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHTML(dictionary.reportTitle.toUpperCase())}</h1>
    <div class="warehouse">${escapeHTML(warehouseName)}</div>
    <div class="date-range">${formatDate(report.dateRange.from, locale)} - ${formatDate(report.dateRange.to, locale)}</div>
    <div class="date">${escapeHTML(dictionary.generatedOn)}: ${formatDateTime(report.generatedAt, locale)}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>${escapeHTML(dictionary.product)}</th>
        <th>${escapeHTML(dictionary.qty)}</th>
        <th>${escapeHTML(dictionary.unitPrice)}</th>
        <th>${escapeHTML(dictionary.amount)}</th>
        <th>${escapeHTML(dictionary.margin)}</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row">
      <span>${escapeHTML(dictionary.totalQty)}:</span>
      <span>${report.summary.totalQuantity}</span>
    </div>
    <div class="totals-row">
      <span>${escapeHTML(dictionary.totalAmount)}:</span>
      <span>${formatPrice(report.summary.totalAmount)} DH</span>
    </div>
    <div class="totals-row">
      <span>${escapeHTML(dictionary.totalMargin)}:</span>
      <span>${formatPrice(report.summary.totalMargin)} DH</span>
    </div>
  </div>

  <div class="footer">
    ${(dictionary.productsCount ?? "{count} products").replace(
      "{count}",
      report.items.length.toString()
    )}
  </div>
</body>
</html>
`
}

// Helper functions
function escapeHTML(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function formatPrice(value: number): string {
  return value.toFixed(2)
}

function formatDate(date: Date, locale = "en"): string {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(date))
}

function formatDateTime(date: Date, locale = "en"): string {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date))
}

function formatDateForFile(date: Date): string {
  const d = new Date(date)
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`
}
