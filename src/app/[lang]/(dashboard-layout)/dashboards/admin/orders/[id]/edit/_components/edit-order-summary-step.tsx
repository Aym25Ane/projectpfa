"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertTriangle,
  ArrowLeft,
  FileCheck,
  Package,
  Save,
  User,
} from "lucide-react"

import type { EditStepProps } from "../types"

import { formatPrice } from "@/lib/format"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { editOrder } from "../_lib/actions"

export function EditOrderSummaryStep({ orderId, order }: EditStepProps) {
  const router = useRouter()

  const [isSaving, setIsSaving] = React.useState(false)

  // Get data from session storage
  const [cartItems] = React.useState(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("editOrderCartItems")
      return saved ? JSON.parse(saved) : []
    }
    return []
  })

  const [customerData] = React.useState(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("editOrderCustomerData")
      return saved
        ? JSON.parse(saved)
        : {
            customerData: {
              name: order.customer.name || "",
              phone: order.customer.phone,
              address: order.address,
              notes: order.notes || "",
            },
            selectedDeliveryFeeId: order.deliveryFeeId,
            paymentMethod: order.paymentMethod,
          }
    }
    return {}
  })

  // Analyze changes
  const activeItems = cartItems.filter((item: any) => !item.isRemoved)
  const existingItems = activeItems.filter(
    (item: any) => item.isExisting && !item.isRemoved
  )
  const newItems = activeItems.filter((item: any) => !item.isExisting)
  const modifiedItems = existingItems.filter((item: any) => item.isModified)
  const removedItems = cartItems.filter((item: any) => item.isRemoved)

  // Calculate totals
  const totalItems = activeItems.reduce(
    (sum: number, item: any) => sum + item.quantity,
    0
  )
  const totalValue = activeItems.reduce(
    (sum: number, item: any) => sum + item.sellingPrice * item.quantity,
    0
  )

  const deliveryFee = order.deliveryFee.fee // This should be updated based on selectedDeliveryFeeId
  const finalTotal = totalValue + deliveryFee

  // Handle saving changes
  const handleSaveChanges = async () => {
    setIsSaving(true)
    try {
      // Prepare data for the edit order action
      const editData = {
        id: orderId,
        customerId: order.customerId,
        customerInfo: customerData.customerData,
        existingItems: modifiedItems.map((item: any) => ({
          id: item.orderItemId,
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          price: item.sellingPrice,
          totalPrice: item.sellingPrice * item.quantity,
        })),
        newItems: newItems.map((item: any) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          price: item.sellingPrice,
        })),
        removedItemIds: removedItems
          .map((item: any) => item.orderItemId)
          .filter(Boolean),
        deliveryFeeId: customerData.selectedDeliveryFeeId,
        deliveryFeeAmount: customerData.customerData.deliveryFee || 0,
        paymentMethod: customerData.paymentMethod,
        status: order.status as "NOT_CONFIRMED" | "CONFIRMED",
        paymentStatus: order.paymentStatus,
        notes: customerData.customerData.notes,
      }

      const result = await editOrder(editData)

      if (result.success) {
        // Clear session storage
        sessionStorage.removeItem("editOrderCartItems")
        sessionStorage.removeItem("editOrderCustomerData")

        toast.success(result.message || "Order updated successfully")
        router.push(`/dashboards/admin/orders/${orderId}`)
      } else {
        toast.error(result.error || "Failed to update order")
      }
    } catch (error) {
      console.error("Error saving order changes:", error)
      toast.error("An error occurred while saving changes")
    } finally {
      setIsSaving(false)
    }
  }

  // Handle going back
  const handleGoBack = () => {
    router.push(`/dashboards/admin/orders/${orderId}/edit?step=2`)
  }

  const hasChanges =
    newItems.length > 0 || modifiedItems.length > 0 || removedItems.length > 0

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content */}
      <div className="lg:col-span-2 space-y-6">
        {/* Changes Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck className="h-5 w-5" />
              Order Changes Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!hasChanges ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  No changes detected. The order will remain unchanged.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-3 bg-green-50 rounded">
                    <p className="text-lg font-bold text-green-600">
                      {newItems.length}
                    </p>
                    <p className="text-sm text-green-700">New Items</p>
                  </div>
                  <div className="text-center p-3 bg-blue-50 rounded">
                    <p className="text-lg font-bold text-blue-600">
                      {modifiedItems.length}
                    </p>
                    <p className="text-sm text-blue-700">Modified Items</p>
                  </div>
                  <div className="text-center p-3 bg-red-50 rounded">
                    <p className="text-lg font-bold text-red-600">
                      {removedItems.length}
                    </p>
                    <p className="text-sm text-red-700">Removed Items</p>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded">
                    <p className="text-lg font-bold text-gray-600">
                      {existingItems.length - modifiedItems.length}
                    </p>
                    <p className="text-sm text-gray-700">Unchanged</p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Updated Order Items */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Updated Order Items ({totalItems} items)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeItems.map((item: any) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {item.imageUrl && (
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            className="h-8 w-8 rounded object-cover"
                          />
                        )}
                        <div>
                          <p className="font-medium text-sm">
                            {item.productName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.productCode} • {item.variantDetails}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{formatPrice(item.sellingPrice)}</TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>
                      {formatPrice(item.sellingPrice * item.quantity)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Badge
                          variant={item.isExisting ? "secondary" : "default"}
                          className="text-xs w-fit"
                        >
                          {item.isExisting ? "Existing" : "New"}
                        </Badge>
                        {item.isModified && (
                          <Badge
                            variant="outline"
                            className="text-xs text-amber-600 w-fit"
                          >
                            Modified
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Removed Items */}
        {removedItems.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-red-600">Removed Items</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {removedItems.map((item: any) => (
                    <TableRow key={item.id} className="opacity-75">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div>
                            <p className="font-medium text-sm line-through">
                              {item.productName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.productCode}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="line-through">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="line-through">
                        {formatPrice(item.sellingPrice * item.quantity)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Customer Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="font-medium">Name</p>
                <p className="text-muted-foreground">
                  {customerData.customerData?.name}
                </p>
              </div>
              <div>
                <p className="font-medium">Phone</p>
                <p className="text-muted-foreground">
                  {customerData.customerData?.phone}
                </p>
              </div>
            </div>
            <div>
              <p className="font-medium text-sm">Address</p>
              <p className="text-muted-foreground text-sm">
                {customerData.customerData?.address}
              </p>
            </div>
            {customerData.customerData?.notes && (
              <div>
                <p className="font-medium text-sm">Notes</p>
                <p className="text-muted-foreground text-sm italic">
                  {customerData.customerData.notes}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        {/* Final Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Final Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Original Items:</span>
                <span>{order.orderItems.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Updated Items:</span>
                <span>{totalItems}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>{formatPrice(totalValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Delivery Fee:</span>
                <span>{formatPrice(deliveryFee)}</span>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between font-medium">
                <span>New Total:</span>
                <span className="text-green-600">
                  {formatPrice(finalTotal)}
                </span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Original Total:</span>
                <span>
                  {formatPrice(order.totalPrice + order.deliveryFeeAmount)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Difference:</span>
                <span
                  className={
                    finalTotal !== order.totalPrice + order.deliveryFeeAmount
                      ? finalTotal > order.totalPrice + order.deliveryFeeAmount
                        ? "text-red-600"
                        : "text-green-600"
                      : "text-muted-foreground"
                  }
                >
                  {finalTotal > order.totalPrice + order.deliveryFeeAmount
                    ? "+"
                    : ""}
                  {formatPrice(
                    finalTotal - (order.totalPrice + order.deliveryFeeAmount)
                  )}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <Badge variant="outline" className="text-xs">
                Payment: {customerData.paymentMethod?.replace(/_/g, " ")}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="space-y-3">
          <Button
            onClick={handleSaveChanges}
            className="w-full"
            disabled={isSaving}
          >
            {isSaving ? (
              "Saving Changes..."
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Order Changes
              </>
            )}
          </Button>

          <Button
            variant="outline"
            onClick={handleGoBack}
            className="w-full"
            disabled={isSaving}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Customer Info
          </Button>

          <Button
            variant="ghost"
            className="w-full"
            disabled={isSaving}
            asChild
          >
            <a href={`/dashboards/admin/orders/${orderId}`}>Cancel Changes</a>
          </Button>
        </div>

        {/* Warning */}
        {hasChanges && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              Saving will immediately update the order and adjust warehouse
              stock quantities. This action cannot be easily undone.
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  )
}
