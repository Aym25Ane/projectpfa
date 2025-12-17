import type { StockExportData } from "./types"

/**
 * Generate thermal receipt HTML for stock export.
 * Designed for 80mm thermal receipt printers (same as POS order tickets).
 */
export function generateStockReceiptHTML(data: StockExportData): string {
  const rows = data.rows
    .map(
      (row) => `
    <tr>
      <td class="product-cell">
        <div class="product-name">${escapeHTML(row.productName)}</div>
      </td>
      <td class="qty-cell">${row.qte}</td>
      <td class="price-cell">${formatPrice(row.pa)}</td>
      <td class="price-cell">${formatPrice(row.pg)}</td>
      <td class="price-cell">${formatPrice(row.pv)}</td>
      <td class="value-cell">${formatPrice(row.valeur)}</td>
    </tr>
  `
    )
    .join("")

  return `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>État du Stock - ${escapeHTML(data.warehouseName)}</title>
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

    .header .date {
      font-size: 10px;
      color: #333;
      margin-top: 4px;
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
    .price-cell,
    .value-cell {
      text-align: right;
      font-size: 10px;
      font-weight: bold;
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
    <h1>ÉTAT DU STOCK</h1>
    <div class="warehouse">${escapeHTML(data.warehouseName)}</div>
    <div class="date">${formatDateTime(data.generatedAt)}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Produit</th>
        <th>Qté</th>
        <th>PA</th>
        <th>PG</th>
        <th>PV</th>
        <th>Valeur</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-row">
      <span>Qté Total:</span>
      <span>${data.totals.totalQte}</span>
    </div>
    <div class="totals-row">
      <span>Valeur Total:</span>
      <span>${formatPrice(data.totals.totalValeur)} DH</span>
    </div>
  </div>

  <div class="footer">
    ${data.rows.length} article(s)
  </div>
</body>
</html>
`
}

/**
 * Open print dialog with stock receipt.
 */
export function printStockReceipt(data: StockExportData): void {
  const html = generateStockReceiptHTML(data)

  const printWindow = window.open("", "_blank", "width=400,height=600")
  if (!printWindow) {
    console.error("Failed to open print window")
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

// --- Helpers ---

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

function formatDateTime(date: Date): string {
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}
