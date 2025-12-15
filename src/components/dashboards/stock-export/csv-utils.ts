import type { StockExportData } from "./types"

/**
 * Generate CSV content from stock export data.
 * Uses semicolon separator for better Excel compatibility in French locales.
 */
export function generateStockCSV(data: StockExportData): string {
  const headers = ["Produit", "Qté", "PA", "PG", "PV", "Valeur"]
  const separator = ";"

  const lines: string[] = [
    // Header row
    headers.join(separator),
    // Data rows
    ...data.rows.map((row) =>
      [
        escapeCSV(row.productName),
        row.qte.toString(),
        formatPrice(row.pa),
        formatPrice(row.pg),
        formatPrice(row.pv),
        formatPrice(row.valeur),
      ].join(separator)
    ),
    // Empty row before totals
    "",
    // Totals row
    [
      "TOTAL",
      data.totals.totalQte.toString(),
      "",
      "",
      "",
      formatPrice(data.totals.totalValeur),
    ].join(separator),
  ]

  return lines.join("\n")
}

/**
 * Trigger CSV download in browser.
 */
export function downloadCSV(data: StockExportData): void {
  const csv = generateStockCSV(data)
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)

  const filename = `stock_${data.warehouseName.replace(/\s+/g, "_")}_${formatDate(data.generatedAt)}.csv`

  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// --- Helpers ---

function escapeCSV(value: string): string {
  if (value.includes(";") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function formatPrice(value: number): string {
  return value.toFixed(2)
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, "")
}
