"use client"

import * as React from "react"
import { CheckCircle, Download, Printer, Receipt, X } from "lucide-react"

import type { POSSaleWithDetails } from "../types"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

interface OrderTicketProps {
  order: POSSaleWithDetails
  onClose: () => void
}

export function OrderTicket({ order, onClose }: OrderTicketProps) {
  const ticketRef = React.useRef<HTMLDivElement>(null)
  const [printerWidth, setPrinterWidth] = React.useState<"58mm" | "80mm">(
    "80mm"
  )

  // Detect preferred printer width (could be stored in localStorage or user preferences)
  React.useEffect(() => {
    const savedWidth = localStorage.getItem("thermal-printer-width") as
      | "58mm"
      | "80mm"
    if (savedWidth) {
      setPrinterWidth(savedWidth)
    }
  }, [])

  // Enhanced print functionality for thermal receipt printers
  const handlePrint = React.useCallback(() => {
    const printContent = ticketRef.current
    if (!printContent) return

    // Create a dedicated print window with thermal printer optimization
    const printWindow = window.open("", "_blank", "width=350,height=600")
    if (!printWindow) return

    // Get the CSS from our dedicated print stylesheet with dynamic width
    const thermalCSS = `
      /* Thermal Receipt Printer Optimized Styles - ${printerWidth} */
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      
      body {
        font-family: 'Courier New', 'Liberation Mono', monospace;
        font-size: ${printerWidth === "58mm" ? "12px" : "13px"};
        font-weight: bold;
        line-height: 1.4;
        color: #000;
        background: #fff;
        margin: 0;
        padding: 0;
        width: ${printerWidth};
        max-width: ${printerWidth === "58mm" ? "219px" : "302px"};
      }
      
      .receipt {
        width: 100%;
        margin: 0;
        padding: 3mm;
        background: white;
      }
      
      .center { text-align: center; }
      .left { text-align: left; }
      .right { text-align: right; }
      .bold { font-weight: bold; }
      .extra-bold { font-weight: 900; }
      .large { 
        font-size: ${printerWidth === "58mm" ? "16px" : "18px"}; 
        font-weight: 900; 
        letter-spacing: 1px;
      }
      .medium { 
        font-size: ${printerWidth === "58mm" ? "13px" : "15px"}; 
        font-weight: bold;
      }
      .small { 
        font-size: ${printerWidth === "58mm" ? "11px" : "13px"}; 
        font-weight: bold;
      }
      .tiny { 
        font-size: ${printerWidth === "58mm" ? "10px" : "12px"}; 
        font-weight: bold;
      }
      
      .separator {
        border-top: 1px dashed #333;
        margin: 4px 0;
        width: 100%;
      }
      
      .thick-separator {
        border-top: 2px solid #000;
        margin: 6px 0;
        width: 100%;
      }
      
      .logo-area {
        margin: 6px 0;
        text-align: center;
      }
      
      .logo-text {
        font-size: ${printerWidth === "58mm" ? "20px" : "24px"};
        font-weight: 900;
        letter-spacing: 2px;
        margin: 4px 0;
      }
      
      .row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin: 1px 0;
        width: 100%;
      }
      
      .row-3 {
        display: flex;
        justify-content: space-between;
        width: 100%;
      }
      
      .row-3 > div {
        flex: 1;
      }
      
      .row-3 > div:nth-child(2) {
        text-align: center;
      }
      
      .row-3 > div:nth-child(3) {
        text-align: right;
      }
      
      .store-header {
        margin-bottom: 6px;
      }
      
      .order-info,
      .customer-info,
      .items-section,
      .totals-section,
      .payment-section {
        margin: 6px 0;
      }
      
      .footer-section {
        margin-top: 8px;
      }
      
      .item-name {
        font-weight: 900;
        margin-bottom: 2px;
        font-size: ${printerWidth === "58mm" ? "13px" : "15px"};
      }
      
      .item-details {
        font-size: ${printerWidth === "58mm" ? "11px" : "13px"};
        font-weight: bold;
        color: #333;
        margin: 0 0 2px 4px;
      }
      
      .item-line {
        margin-bottom: 6px;
      }
      
      .total-line {
        margin: 3px 0;
      }
      
      .grand-total {
        font-size: ${printerWidth === "58mm" ? "16px" : "18px"};
        font-weight: 900;
        margin: 6px 0;
        letter-spacing: 1px;
      }
      
      .print-timestamp {
        margin-top: 4px;
        padding-top: 4px;
        border-top: 1px dotted #666;
        font-size: 9px;
        color: #666;
      }
      
      .line-break {
        white-space: pre-line;
      }
      
      /* Critical print styles for thermal printers */
      @media print {
        body {
          margin: 0 !important;
          padding: 0 !important;
          width: ${printerWidth} !important;
          max-width: ${printerWidth} !important;
        }
        
        .receipt {
          width: ${printerWidth} !important;
          max-width: ${printerWidth} !important;
          margin: 0 !important;
          padding: 1mm !important;
        }
        
        /* Force black text on white background */
        * {
          color: #000 !important;
          background: transparent !important;
        }
        
        .separator,
        .double-separator {
          border-color: #000 !important;
        }
        
        /* Prevent page breaks within items */
        .item-line,
        .row,
        .total-line {
          page-break-inside: avoid;
        }
        
        /* Hide screen elements */
        .no-print {
          display: none !important;
        }
      }
    `

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - ${order.saleNumber}</title>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>${thermalCSS}</style>
      </head>
      <body>
        ${printContent.innerHTML}
        <script>
          // Auto-print when window loads
          window.onload = function() {
            setTimeout(function() {
              window.print();
              // Close window after printing (optional)
              setTimeout(function() {
                window.close();
              }, 100);
            }, 250);
          }
          
          // Handle print dialog result
          window.onafterprint = function() {
            window.close();
          }
        </script>
      </body>
      </html>
    `)

    printWindow.document.close()
    printWindow.focus()
  }, [order.saleNumber, printerWidth])

  // Download as image functionality (simplified)
  const handleDownload = React.useCallback(() => {
    // In a real implementation, you would use html2canvas or similar
    // to convert the receipt to an image and download it
    alert("Download functionality would be implemented here")
  }, [])

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <DialogTitle className="sr-only">
          Order Receipt - {order.saleNumber}
        </DialogTitle>

        {/* Header */}
        <div className="flex items-center justify-between p-6 pb-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-green-600" />
            <h2 className="text-lg font-semibold">Order Complete</h2>
          </div>

          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Success Message */}
        <div className="px-6">
          <Card className="border-green-200 bg-green-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="h-8 w-8 text-green-600" />
                <div>
                  <p className="font-medium text-green-800">
                    Order Created Successfully!
                  </p>
                  <p className="text-sm text-green-600">
                    Order #{order.saleNumber}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Receipt Content */}
        <div className="flex-1 overflow-auto px-6">
          <div ref={ticketRef} className="receipt-content">
            <ReceiptContent order={order} />
          </div>
        </div>

        {/* Actions */}
        <div className="border-t p-6 space-y-4">
          {/* Printer Settings */}
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              <Printer className="h-4 w-4 text-gray-600" />
              <span className="text-sm font-medium">Printer Width:</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant={printerWidth === "58mm" ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setPrinterWidth("58mm")
                  localStorage.setItem("thermal-printer-width", "58mm")
                }}
              >
                58mm
              </Button>
              <Button
                variant={printerWidth === "80mm" ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setPrinterWidth("80mm")
                  localStorage.setItem("thermal-printer-width", "80mm")
                }}
              >
                80mm
              </Button>
            </div>
          </div>

          {/* Print Actions */}
          <div className="flex gap-3">
            <Button onClick={handlePrint} className="flex-1 h-12" size="lg">
              <Printer className="h-5 w-5 mr-2" />
              Print Receipt ({printerWidth})
            </Button>

            <Button
              onClick={handleDownload}
              variant="outline"
              className="flex-1 h-12"
              size="lg"
            >
              <Download className="h-5 w-5 mr-2" />
              Download
            </Button>
          </div>

          <Button
            onClick={onClose}
            variant="outline"
            className="w-full h-12"
            size="lg"
          >
            New Order
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Separate Receipt Content Component for better print formatting
interface ReceiptContentProps {
  order: POSSaleWithDetails
}

function ReceiptContent({ order }: ReceiptContentProps) {
  const formatDateOnly = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "2-digit",
    }).format(new Date(date))
  }

  const formatTimeOnly = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(date))
  }

  return (
    <div className="receipt font-mono text-sm space-y-4 bg-white p-6 border rounded-lg">
      {/* Thermal Printer Optimized Receipt */}
      <div className="receipt">
        {/* Logo and Store Header */}
        <div className="store-header center">
          <div className="logo-area">
            <div className="logo-text">MAROC AFFILIATE</div>
          </div>
          <div className="medium">{order.warehouse.name}</div>
          <div className="small">{order.warehouse.address}</div>
          <div className="small">{order.warehouse.city}</div>
        </div>

        <div className="separator"></div>

        {/* Order Info Section */}
        <div className="order-info">
          <div className="row">
            <span className="medium">Sale #:</span>
            <span className="medium extra-bold">{order.saleNumber}</span>
          </div>
          <div className="row">
            <span className="medium">Date:</span>
            <span className="medium">{formatDateOnly(order.createdAt)}</span>
          </div>
          <div className="row">
            <span className="medium">Time:</span>
            <span className="medium">{formatTimeOnly(order.createdAt)}</span>
          </div>
        </div>

        <div className="separator"></div>

        {/* Customer Info */}
        <div className="customer-info">
          <div className="medium extra-bold">CUSTOMER:</div>
          <div className="medium">
            {order.customer?.name || order.customerName || "Walk-in Customer"}
          </div>
          {(order.customer?.phone || order.customerPhone) &&
            (order.customer?.phone || order.customerPhone) !==
              "000-000-0000" && (
              <div className="medium">
                Tel: {order.customer?.phone || order.customerPhone}
              </div>
            )}
        </div>

        <div className="separator"></div>

        {/* Items Header */}
        <div className="items-section">
          <div className="medium extra-bold center">ITEMS</div>
          <div className="separator"></div>

          {order.items.map((item, index) => (
            <div key={index} className="item-line">
              {/* Item Name */}
              <div className="medium extra-bold">{item.productName}</div>

              {/* Item Details */}
              <div className="small">{item.variantName}</div>

              {/* Quantity, Price, and Total */}
              <div className="row-3">
                <div className="medium">{item.quantity} x</div>
                <div className="medium">${item.unitPrice.toFixed(2)}</div>
                <div className="medium extra-bold">
                  ${item.totalPrice.toFixed(2)}
                </div>
              </div>

              {index < order.items.length - 1 && (
                <div
                  style={{ margin: "4px 0", borderBottom: "1px dotted #999" }}
                ></div>
              )}
            </div>
          ))}
        </div>

        <div className="separator"></div>

        {/* Totals Section */}
        <div className="totals-section">
          {order.discountAmount > 0 && (
            <>
              <div className="row">
                <span className="medium">Subtotal:</span>
                <span className="medium">${order.subtotal.toFixed(2)}</span>
              </div>
              <div className="row">
                <span className="medium">Discount:</span>
                <span className="medium">
                  -${order.discountAmount.toFixed(2)}
                </span>
              </div>
            </>
          )}
          {order.loyaltyDiscount > 0 && (
            <div className="row">
              <span className="medium">Loyalty Discount:</span>
              <span className="medium">
                -${order.loyaltyDiscount.toFixed(2)}
              </span>
            </div>
          )}
          <div className="row grand-total">
            <span className="large">TOTAL:</span>
            <span className="large extra-bold">
              ${order.totalAmount.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="separator"></div>

        {/* Payment Section */}
        <div className="payment-section">
          <div className="row">
            <span className="medium">Payment:</span>
            <span className="medium extra-bold">
              {order.paymentMethod.replace("_", " ")}
            </span>
          </div>
          {order.loyaltyPointsEarned > 0 && (
            <div className="row">
              <span className="medium">Points Earned:</span>
              <span className="medium extra-bold">
                +{order.loyaltyPointsEarned}
              </span>
            </div>
          )}
        </div>

        <div className="separator"></div>

        {/* Footer */}
        <div className="footer-section center">
          <div className="large extra-bold">THANK YOU!</div>
          <div className="medium">Visit us again soon</div>
          <div className="medium">www.marocaffiliate.com</div>
        </div>
      </div>
    </div>
  )
}
