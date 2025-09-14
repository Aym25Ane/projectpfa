"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Printer, Receipt, CheckCircle, X, Download } from "lucide-react"
import type { POSOrderWithDetails } from "../types"

interface OrderTicketProps {
  order: POSOrderWithDetails
  onClose: () => void
}

export function OrderTicket({ order, onClose }: OrderTicketProps) {
  const ticketRef = React.useRef<HTMLDivElement>(null)

  // Print functionality
  const handlePrint = React.useCallback(() => {
    const printContent = ticketRef.current
    if (!printContent) return

    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Receipt - ${order.orderNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: 'Courier New', monospace;
            font-size: 12px;
            line-height: 1.4;
            color: #000;
            background: #fff;
          }
          .receipt { 
            width: 80mm;
            max-width: 300px;
            margin: 0 auto;
            padding: 10px;
          }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .large { font-size: 14px; }
          .separator { 
            border-top: 1px dashed #000; 
            margin: 8px 0;
          }
          .row { 
            display: flex; 
            justify-content: space-between;
            margin: 2px 0;
          }
          .item-name { font-weight: bold; }
          .item-details { font-size: 10px; color: #666; }
          @media print {
            body { margin: 0; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        ${printContent.innerHTML}
      </body>
      </html>
    `)
    
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
    printWindow.close()
  }, [order.orderNumber])

  // Download as image functionality (simplified)
  const handleDownload = React.useCallback(() => {
    // In a real implementation, you would use html2canvas or similar
    // to convert the receipt to an image and download it
    alert("Download functionality would be implemented here")
  }, [])
  
  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <DialogTitle className="sr-only">Order Receipt - {order.orderNumber}</DialogTitle>
        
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
                    Order #{order.orderNumber}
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
        <div className="border-t p-6 space-y-3">
          <div className="flex gap-3">
            <Button
              onClick={handlePrint}
              className="flex-1 h-12"
              size="lg"
            >
              <Printer className="h-5 w-5 mr-2" />
              Print Receipt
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
  order: POSOrderWithDetails
}

function ReceiptContent({ order }: ReceiptContentProps) {
  const formatDateTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(new Date(date))
  }

  return (
    <div className="receipt font-mono text-sm space-y-4 bg-white p-6 border rounded-lg">
      {/* Store Header */}
      <div className="text-center space-y-1">
        <div className="text-lg font-bold">{order.fulfillmentWarehouse.name}</div>
        <div className="text-sm">{order.fulfillmentWarehouse.address}</div>
        <div className="text-sm">{order.fulfillmentWarehouse.city}</div>
      </div>

      <Separator />

      {/* Order Info */}
      <div className="space-y-1">
        <div className="flex justify-between">
          <span>Order #:</span>
          <span className="font-bold">{order.orderNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{formatDateTime(order.createdAt)}</span>
        </div>
        <div className="flex justify-between">
          <span>Status:</span>
          <Badge variant="secondary" className="text-xs">
            {order.status}
          </Badge>
        </div>
      </div>

      <Separator />

      {/* Customer Info */}
      <div className="space-y-1">
        <div className="font-bold">Customer:</div>
        <div>{order.customer.name || "Walk-in Customer"}</div>
        {order.customer.phone !== "000-000-0000" && (
          <div>{order.customer.phone}</div>
        )}
      </div>

      <Separator />

      {/* Order Items */}
      <div className="space-y-3">
        <div className="font-bold">Items:</div>
        
        {order.orderItems.map((item, index) => (
          <div key={index} className="space-y-1">
            <div className="font-semibold">
              {item.productVariantAssignment.product.name}
            </div>
            <div className="text-sm text-gray-600 ml-2">
              {item.productVariantAssignment.productVariant.name}
            </div>
            <div className="text-sm text-gray-600 ml-2">
              SKU: {item.productVariantAssignment.productVariant.sku}
            </div>
            <div className="flex justify-between">
              <span>{item.quantity} × ${item.price.toFixed(2)}</span>
              <span className="font-medium">${item.totalPrice.toFixed(2)}</span>
            </div>
          </div>
        ))}
      </div>

      <Separator />

      {/* Totals */}
      <div className="space-y-2">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>${order.totalPrice.toFixed(2)}</span>
        </div>
        
        <div className="flex justify-between">
          <span>Delivery Fee:</span>
          <span>${order.deliveryFeeAmount.toFixed(2)}</span>
        </div>

        <Separator />
        
        <div className="flex justify-between text-lg font-bold">
          <span>Total:</span>
          <span>${(order.totalPrice + order.deliveryFeeAmount).toFixed(2)}</span>
        </div>
      </div>

      <Separator />

      {/* Payment Info */}
      <div className="space-y-1">
        <div className="flex justify-between">
          <span>Payment Method:</span>
          <span>{order.paymentMethod.replace('_', ' ')}</span>
        </div>
        <div className="flex justify-between">
          <span>Payment Status:</span>
          <Badge variant={order.paymentStatus === "PAID" ? "default" : "secondary"} className="text-xs">
            {order.paymentStatus}
          </Badge>
        </div>
      </div>

      <Separator />

      {/* Footer */}
      <div className="text-center text-sm space-y-1">
        <div>Thank you for your purchase!</div>
        <div>Visit us again soon</div>
        {order.notes && (
          <div className="mt-2 text-xs text-gray-600">
            Note: {order.notes}
          </div>
        )}
      </div>

      {/* Print Timestamp */}
      <div className="text-center text-xs text-gray-500 border-t pt-2">
        Printed: {formatDateTime(new Date())}
      </div>
    </div>
  )
}
