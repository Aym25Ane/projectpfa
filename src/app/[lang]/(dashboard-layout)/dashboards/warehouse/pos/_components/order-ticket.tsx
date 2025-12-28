"use client"

import * as React from "react"
import { CheckCircle, Download, Printer, Receipt, X } from "lucide-react"

import type { POSSaleWithDetails } from "../types"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import type { POSPrintableSale } from "@/components/dashboards/pos-sales/_lib/print-utils"
import {
  generateOrderReceiptHTML,
  printOrderReceipt,
} from "@/components/dashboards/pos-sales/_lib/print-utils"

interface OrderTicketProps {
  order: POSSaleWithDetails
  onClose: () => void
}

export function OrderTicket({ order, onClose }: OrderTicketProps) {
  const [printerWidth, setPrinterWidth] = React.useState<"58mm" | "80mm">(
    "80mm"
  )

  const printableSale = React.useMemo(() => buildPrintableSale(order), [order])

  const receiptPreviewHTML = React.useMemo(
    () =>
      generateOrderReceiptHTML(printableSale, printerWidth, {
        includePrintScript: false,
      }),
    [printableSale, printerWidth]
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
    const success = printOrderReceipt(printableSale, printerWidth)
    if (!success) {
      console.error("Unable to open print window")
    }
  }, [printableSale, printerWidth])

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
          <div className="rounded-lg border bg-white p-2">
            <iframe
              key={`${order.id}-${printerWidth}`}
              srcDoc={receiptPreviewHTML}
              title={`Receipt preview ${order.saleNumber}`}
              className="h-[520px] w-full rounded-md border bg-white"
              sandbox="allow-same-origin"
            />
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

function buildPrintableSale(order: POSSaleWithDetails): POSPrintableSale {
  const customerName = order.customer?.name ?? order.customerName ?? null
  const customerPhone = order.customer?.phone ?? order.customerPhone ?? null

  return {
    saleNumber: order.saleNumber,
    createdAt: order.createdAt,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount ?? 0,
    loyaltyDiscount: order.loyaltyDiscount ?? 0,
    totalAmount: order.totalAmount,
    paymentMethod: order.paymentMethod,
    paidAt: order.paidAt,
    loyaltyPointsEarned: order.loyaltyPointsEarned ?? 0,
    loyaltyPointsUsed: order.loyaltyPointsUsed ?? 0,
    customer:
      customerName || customerPhone
        ? {
            name: customerName,
            phone: customerPhone,
          }
        : null,
    cashier: {
      firstName: order.cashier.firstName,
      lastName: order.cashier.lastName,
    },
    warehouse: {
      name: order.warehouse.name,
      city: order.warehouse.city,
    },
    items: order.items.map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      sku: item.sku,
    })),
  }
}
