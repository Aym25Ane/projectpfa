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
      font-size: 10px;
      line-height: 1.3;
      width: 76mm;
      max-width: 76mm;
    }

    .header {
      text-align: center;
      padding-bottom: 4px;
      border-bottom: 1px dashed #000;
      margin-bottom: 4px;
    }

    .header h1 {
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 2px;
    }

    .header .warehouse {
      font-size: 12px;
      font-weight: bold;
    }

    .header .date {
      font-size: 9px;
      color: #333;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
    }

    thead {
      border-bottom: 1px solid #000;
    }

    th {
      font-weight: bold;
      text-align: left;
      padding: 2px 1px;
      font-size: 8px;
    }

    td {
      padding: 2px 1px;
      vertical-align: top;
    }

    .product-cell {
      max-width: 32mm;
      overflow: hidden;
    }

    .product-name {
      font-weight: bold;
      font-size: 9px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .qty-cell,
    .price-cell,
    .value-cell {
      text-align: right;
      font-size: 9px;
    }

    .totals {
      border-top: 1px dashed #000;
      margin-top: 4px;
      padding-top: 4px;
    }

    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      font-weight: bold;
      padding: 2px 0;
    }

    .footer {
      margin-top: 8px;
      padding-top: 4px;
      border-top: 1px dashed #000;
      text-align: center;
      font-size: 8px;
      color: #666;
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
