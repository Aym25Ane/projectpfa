import type { POSPaymentMethod } from "@prisma/client"

export interface POSPrintableSaleItem {
  id?: string | number
  productName: string
  variantName?: string | null
  quantity: number
  unitPrice: number
  totalPrice: number
  sku?: string | null
}

export interface POSPrintableSale {
  saleNumber: string
  createdAt: Date
  subtotal: number
  discountAmount: number
  loyaltyDiscount: number
  totalAmount: number
  paymentMethod: POSPaymentMethod | string
  paidAt?: Date | null
  loyaltyPointsEarned: number
  loyaltyPointsUsed: number
  customer?: {
    name?: string | null
    phone?: string | null
  } | null
  cashier: {
    firstName?: string | null
    lastName?: string | null
    email?: string | null
  }
  warehouse: {
    name: string
    city?: string | null
  }
  items: POSPrintableSaleItem[]
}

interface ReceiptOptions {
  includePrintScript?: boolean
}

/**
 * Generate thermal receipt HTML for a POS sale.
 * Designed for 80mm thermal receipt printers.
 */
export function generateOrderReceiptHTML(
  sale: POSPrintableSale,
  printerWidth: "58mm" | "80mm" = "80mm",
  options: ReceiptOptions = {}
): string {
  const { includePrintScript = true } = options
  const formatDateOnly = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    }).format(new Date(date))
  }

  const formatTimeOnly = (date: Date) => {
    return new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date))
  }

  const fontSize = printerWidth === "58mm" ? "12px" : "13px"
  const largeFontSize = printerWidth === "58mm" ? "16px" : "18px"
  const mediumFontSize = printerWidth === "58mm" ? "13px" : "15px"
  const smallFontSize = printerWidth === "58mm" ? "11px" : "13px"
  const maxWidth = printerWidth === "58mm" ? "219px" : "302px"

  const itemsHTML = sale.items
    .map(
      (item, index) => `
      <div class="item-line">
        <div class="item-name">${escapeHTML(item.productName)}</div>
        ${item.variantName ? `<div class="item-variant">${escapeHTML(item.variantName)}</div>` : ""}
        <div class="item-details">
          <span>${item.quantity} x ${formatPrice(item.unitPrice)}</span>
          <span class="item-total">${formatPrice(item.totalPrice)}</span>
        </div>
        ${index < sale.items.length - 1 ? '<div class="item-separator"></div>' : ""}
      </div>
    `
    )
    .join("")

  return `
<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Receipt - ${sale.saleNumber}</title>
  <style>
    @page {
      size: ${printerWidth} auto;
      margin: 2mm;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: 'Courier New', 'Liberation Mono', monospace;
      font-size: ${fontSize};
      font-weight: bold;
      line-height: 1.4;
      color: #000;
      background: #fff;
      width: ${printerWidth};
      max-width: ${maxWidth};
    }

    .receipt {
      width: 100%;
      padding: 3mm;
    }

    .center { text-align: center; }
    .right { text-align: right; }
    
    .large { 
      font-size: ${largeFontSize}; 
      font-weight: 900; 
    }
    
    .medium { 
      font-size: ${mediumFontSize}; 
      font-weight: bold;
    }
    
    .small { 
      font-size: ${smallFontSize}; 
      font-weight: bold;
    }

    .separator {
      border-top: 2px solid #000;
      margin: 6px 0;
    }

    .dashed-separator {
      border-top: 1px dashed #000;
      margin: 4px 0;
    }

    .header {
      text-align: center;
      margin-bottom: 8px;
    }

    .logo-text {
      font-size: ${printerWidth === "58mm" ? "18px" : "22px"};
      font-weight: 900;
      letter-spacing: 2px;
      margin: 4px 0;
    }

    .warehouse-name {
      font-size: ${mediumFontSize};
      font-weight: bold;
      margin: 2px 0;
    }

    .info-row {
      display: flex;
      justify-content: space-between;
      margin: 2px 0;
      font-weight: bold;
    }

    .section {
      margin: 8px 0;
    }

    .section-title {
      font-size: ${mediumFontSize};
      font-weight: 900;
      text-align: center;
      margin-bottom: 4px;
    }

    .item-line {
      margin-bottom: 8px;
    }

    .item-name {
      font-size: ${mediumFontSize};
      font-weight: 900;
    }

    .item-variant {
      font-size: ${smallFontSize};
      color: #333;
      margin-left: 4px;
    }

    .item-details {
      display: flex;
      justify-content: space-between;
      font-size: ${smallFontSize};
      font-weight: bold;
    }

    .item-total {
      font-weight: 900;
    }

    .item-separator {
      border-bottom: 1px dotted #666;
      margin: 4px 0;
    }

    .totals-section .info-row {
      font-size: ${mediumFontSize};
    }

    .grand-total {
      display: flex;
      justify-content: space-between;
      font-size: ${largeFontSize};
      font-weight: 900;
      margin: 8px 0;
      padding: 4px 0;
      border-top: 2px solid #000;
      border-bottom: 2px solid #000;
    }

    .footer {
      text-align: center;
      margin-top: 12px;
    }

    .thank-you {
      font-size: ${largeFontSize};
      font-weight: 900;
      margin-bottom: 4px;
    }

    @media print {
      body {
        margin: 0 !important;
        padding: 0 !important;
        width: ${printerWidth} !important;
      }
      
      * {
        color: #000 !important;
        background: transparent !important;
      }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <!-- Header -->
    <div class="header">
  <div class="logo-text">Noure Hijab</div>
      <div class="warehouse-name">${escapeHTML(sale.warehouse.name)}</div>
  <div class="small">${escapeHTML(sale.warehouse.city ?? "")}</div>
    </div>

    <div class="separator"></div>

    <!-- Order Info -->
    <div class="section">
      <div class="info-row">
        <span>Vente #:</span>
        <span>${sale.saleNumber}</span>
      </div>
      <div class="info-row">
        <span>Date:</span>
        <span>${formatDateOnly(sale.createdAt)}</span>
      </div>
      <div class="info-row">
        <span>Heure:</span>
        <span>${formatTimeOnly(sale.createdAt)}</span>
      </div>
      <div class="info-row">
        <span>Caissier:</span>
        <span>${escapeHTML(sale.cashier.firstName || "")} ${escapeHTML(sale.cashier.lastName || "")}</span>
      </div>
    </div>

    <div class="dashed-separator"></div>

    <!-- Customer -->
    <div class="section">
      <div class="section-title">CLIENT</div>
      <div class="center medium">${escapeHTML(sale.customer?.name || "Client de passage")}</div>
      ${sale.customer?.phone ? `<div class="center small">Tél: ${escapeHTML(sale.customer.phone)}</div>` : ""}
    </div>

    <div class="separator"></div>

    <!-- Items -->
    <div class="section">
      <div class="section-title">ARTICLES</div>
      <div class="dashed-separator"></div>
      ${itemsHTML}
    </div>

    <div class="separator"></div>

    <!-- Totals -->
    <div class="totals-section">
      ${
        sale.discountAmount > 0
          ? `
        <div class="info-row">
          <span>Sous-total:</span>
          <span>${formatPrice(sale.subtotal)} DH</span>
        </div>
        <div class="info-row">
          <span>Remise:</span>
          <span>-${formatPrice(sale.discountAmount)} DH</span>
        </div>
      `
          : ""
      }
      ${
        sale.loyaltyDiscount > 0
          ? `
        <div class="info-row">
          <span>Remise fidélité:</span>
          <span>-${formatPrice(sale.loyaltyDiscount)} DH</span>
        </div>
      `
          : ""
      }
      <div class="grand-total">
        <span>TOTAL:</span>
        <span>${formatPrice(sale.totalAmount)} DH</span>
      </div>
    </div>

    <!-- Payment -->
    <div class="section">
      <div class="info-row">
        <span>Paiement:</span>
        <span>${getPaymentMethodLabel(sale.paymentMethod)}</span>
      </div>
      ${
        sale.loyaltyPointsEarned > 0
          ? `
        <div class="info-row">
          <span>Points gagnés:</span>
          <span>+${sale.loyaltyPointsEarned}</span>
        </div>
      `
          : ""
      }
      ${
        sale.loyaltyPointsUsed > 0
          ? `
        <div class="info-row">
          <span>Points utilisés:</span>
          <span>-${sale.loyaltyPointsUsed}</span>
        </div>
      `
          : ""
      }
    </div>

    <div class="separator"></div>

    <!-- Footer -->
    <div class="footer">
      <div class="thank-you">MERCI!</div>
      <div class="medium">À bientôt</div>
      <div class="small">www.nourhijab.com</div>
    </div>
  </div>

  ${
    includePrintScript
      ? `<script>
    window.onload = function() {
      setTimeout(function() {
        window.print();
        setTimeout(function() {
          window.close();
        }, 100);
      }, 250);
    }
    window.onafterprint = function() {
      window.close();
    }
  </script>`
      : ""
  }
</body>
</html>
`
}

/**
 * Print order receipt in a new window.
 */
export function printOrderReceipt(
  sale: POSPrintableSale,
  printerWidth: "58mm" | "80mm" = "80mm"
): boolean {
  const html = generateOrderReceiptHTML(sale, printerWidth)

  const printWindow = window.open("", "_blank", "width=400,height=600")
  if (!printWindow) {
    return false
  }

  printWindow.document.write(html)
  printWindow.document.close()
  printWindow.focus()

  return true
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

function getPaymentMethodLabel(method: string): string {
  const labels: Record<string, string> = {
    CASH: "Espèces",
    CARD: "Carte",
    BANK_TRANSFER: "Virement",
    MOBILE_PAYMENT: "Paiement Mobile",
    LOAN: "Crédit",
  }
  return labels[method] || method
}
