"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import { Grid3X3, Package, QrCode } from "lucide-react"

import type { EditProductSelectionStepProps } from "../types"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EditOrderCartTable } from "./edit-order-cart-table"
import { EditOrderProductGrid } from "./edit-order-product-grid"
import { EditOrderQRScanner } from "./edit-order-qr-scanner"

export function EditProductSelectionStep({
  orderId,
  order,
  mode,
}: EditProductSelectionStepProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  // Convert existing order items to cart format for editing
  const [cartItems, setCartItems] = React.useState(() => {
    return order.orderItems.map((item: any) => ({
      id: `existing-${item.id}`,
      orderItemId: item.id,
      productId: item.productId,
      variantAssignmentId: item.productVariantAssignmentId,
      warehouseStockId: item.warehouseStockId,
      productName: item.productVariantAssignment.product.name,
      variantDetails:
        item.productVariantAssignment.productVariant?.name || "No Variant",
      productCode: item.productVariantAssignment.product.code,
      sellingPrice: item.price,
      customPrice: item.price, // Add customPrice initialized to the current item price
      quantity: item.quantity,
      availableStock:
        item.warehouseStock.quantity -
        item.warehouseStock.reservedQuantity +
        item.quantity,
      imageUrl: item.productVariantAssignment.product.images?.[0],
      addedAt: new Date(item.createdAt || Date.now()),
      addMethod: "EXISTING" as const,
      isExisting: true,
      isModified: false,
      isRemoved: false,
    }))
  })

  const [hasChanges, setHasChanges] = React.useState(false)

  // Calculate totals
  const activeItems = cartItems.filter((item) => !item.isRemoved)
  const totalItems = activeItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = activeItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )

  // Handle adding new items to cart
  const handleAddToCart = React.useCallback((newItem: any) => {
    setCartItems((prev) => {
      // Check if item already exists
      const existingIndex = prev.findIndex(
        (item) =>
          !item.isRemoved &&
          item.variantAssignmentId === newItem.variantAssignmentId
      )

      if (existingIndex >= 0) {
        // Update existing item quantity
        const updated = [...prev]
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + newItem.quantity,
          isModified: true,
        }
        setHasChanges(true)
        return updated
      } else {
        // Add new item
        const newCartItem = {
          id: `new-${Date.now()}-${Math.random()}`,
          orderItemId: undefined,
          productId: newItem.productId,
          variantAssignmentId: newItem.variantAssignmentId,
          warehouseStockId: newItem.warehouseStockId,
          productName: newItem.productName,
          variantDetails: newItem.variantDetails,
          productCode: newItem.productCode,
          sellingPrice: newItem.sellingPrice,
          customPrice: newItem.customPrice || newItem.sellingPrice, // Add customPrice
          quantity: newItem.quantity,
          availableStock: newItem.availableStock,
          imageUrl: newItem.imageUrl,
          addedAt: new Date(),
          addMethod: newItem.addMethod || ("MANUAL" as const),
          isExisting: false,
          isModified: false,
          isRemoved: false,
        }
        setHasChanges(true)
        return [...prev, newCartItem]
      }
    })

    toast.success(`Added ${newItem.productName} to cart`)
  }, [])

  // Handle updating item quantities
  const handleUpdateQuantity = React.useCallback(
    (itemId: string, newQuantity: number) => {
      if (newQuantity < 1) return

      setCartItems((prev) => {
        const updated = prev.map((item) => {
          if (item.id === itemId) {
            return {
              ...item,
              quantity: newQuantity,
              isModified: true,
            }
          }
          return item
        })
        setHasChanges(true)
        return updated
      })
    },
    []
  )

  // Handle updating item prices
  const handleUpdatePrice = React.useCallback(
    (itemId: string, newPrice: number) => {
      setCartItems((prev) => {
        const updated = prev.map((item) => {
          if (item.id === itemId) {
            return {
              ...item,
              customPrice: newPrice,
              isModified: true,
            }
          }
          return item
        })
        setHasChanges(true)
        return updated
      })
    },
    []
  )

  // Handle removing items
  const handleRemoveItem = React.useCallback((itemId: string) => {
    setCartItems((prev) => {
      const updated = prev
        .map((item) => {
          if (item.id === itemId) {
            if (item.isExisting) {
              // Mark existing items as removed instead of deleting
              return {
                ...item,
                isRemoved: true,
                isModified: true,
              }
            } else {
              // For new items, we'll filter them out
              return null
            }
          }
          return item
        })
        .filter(Boolean) as any[]

      setHasChanges(true)
      return updated
    })

    toast.success("Item removed from cart")
  }, [])

  // Handle proceeding to next step
  const handleProceedToCustomerInfo = () => {
    // Save cart to session storage for persistence
    sessionStorage.setItem("editOrderCartItems", JSON.stringify(cartItems))

    const params = new URLSearchParams(searchParams.toString())
    params.set("step", "2")
    router.push(`/dashboards/admin/orders/${orderId}/edit?${params.toString()}`)
  }

  // Handle mode switching
  const handleModeChange = (newMode: "scanner" | "manual") => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("mode", newMode)
    router.push(`/dashboards/admin/orders/${orderId}/edit?${params.toString()}`)
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content */}
      <div className="lg:col-span-2 space-y-6">
        {/* Mode Selection */}
        <Tabs value={mode} onValueChange={handleModeChange as any}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="scanner" className="flex items-center gap-2">
              <QrCode className="h-4 w-4" />
              QR Scanner
            </TabsTrigger>
            <TabsTrigger value="manual" className="flex items-center gap-2">
              <Grid3X3 className="h-4 w-4" />
              Manual Selection
            </TabsTrigger>
          </TabsList>

          <TabsContent value="scanner">
            <EditOrderQRScanner
              orderId={orderId}
              warehouseId={order.fulfillmentWarehouseId}
              onAddToCart={handleAddToCart}
            />
          </TabsContent>

          <TabsContent value="manual">
            <EditOrderProductGrid
              orderId={orderId}
              warehouseId={order.fulfillmentWarehouseId}
              onAddToCart={handleAddToCart}
            />
          </TabsContent>
        </Tabs>

        {/* Current Cart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Order Items ({totalItems} items)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EditOrderCartTable
              items={cartItems}
              onUpdateQuantity={handleUpdateQuantity}
              onUpdatePrice={handleUpdatePrice}
              onRemoveItem={handleRemoveItem}
            />
          </CardContent>
        </Card>
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        {/* Order Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Original Items:</span>
                <span>{order.orderItems.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Current Items:</span>
                <span>{totalItems}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Modified Items:</span>
                <span className="text-amber-600">
                  {
                    cartItems.filter(
                      (item) => item.isModified && !item.isRemoved
                    ).length
                  }
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Removed Items:</span>
                <span className="text-red-600">
                  {cartItems.filter((item) => item.isRemoved).length}
                </span>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>{formatPrice(totalValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Delivery Fee:</span>
                <span>{formatPrice(order.deliveryFee.fee)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Total:</span>
                <span className="text-green-600">
                  {formatPrice(totalValue + order.deliveryFee.fee)}
                </span>
              </div>
            </div>

            {hasChanges && (
              <div className="pt-2">
                <Badge
                  variant="outline"
                  className="text-amber-600 border-amber-200"
                >
                  Changes Pending
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Warehouse Info */}
        <Card>
          <CardHeader>
            <CardTitle>Warehouse Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p className="font-medium">{order.fulfillmentWarehouse.name}</p>
              <p className="text-sm text-muted-foreground">
                {order.fulfillmentWarehouse.address}
              </p>
              <p className="text-sm text-muted-foreground">
                {order.fulfillmentWarehouse.city}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="space-y-3">
          <Button
            onClick={handleProceedToCustomerInfo}
            className="w-full"
            disabled={totalItems === 0}
          >
            Continue to Customer Info
          </Button>

          <Button variant="outline" className="w-full" asChild>
            <a href={`/dashboards/admin/orders/${orderId}`}>Cancel Edit</a>
          </Button>
        </div>
      </div>
    </div>
  )
}
