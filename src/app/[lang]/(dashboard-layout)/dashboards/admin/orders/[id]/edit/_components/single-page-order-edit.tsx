"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertTriangle,
  Building2,
  Eye,
  EyeOff,
  Grid3X3,
  Package,
  Scan,
  ShoppingCart,
  User,
} from "lucide-react"

import type { CustomerInfo } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/types"
import type { EditStepProps } from "../types"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CustomerInfoForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form"
import { OrderNotesForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-notes-form"
import { OrderProductDialog } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-dialog"
import { OrderProductGrid } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-grid"
import { OrderQRScanner } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-qr-scanner"
import { editOrder } from "../_lib/actions"
import { calculateDeliveryFee } from "../_lib/delivery-utils"
import { EditOrderCartTable } from "./edit-order-cart-table"

export function SinglePageOrderEdit({
  orderId,
  order,
  isWarehouseContext = false,
  isSellerContext = false,
}: EditStepProps) {
  const router = useRouter()

  // Determine base path based on context
  const basePath = isSellerContext
    ? "/dashboards/seller"
    : isWarehouseContext
      ? "/dashboards/warehouse"
      : "/dashboards/admin"

  // State
  const [customerInfo, setCustomerInfo] = React.useState<CustomerInfo | null>(
    () => ({
      id: order.customerId,
      name: order.customer.name || "",
      phone: order.customer.phone,
      address: order.address,
      city: order.deliveryFee.city,
      notes: order.notes || "",
      deliveryFee: order.deliveryFeeAmount, // Use actual delivery fee amount
    })
  )

  // Track initial data to prevent infinite loops
  const initialCustomerDataRef = React.useRef<CustomerInfo | null>({
    id: order.customerId,
    name: order.customer.name || "",
    phone: order.customer.phone,
    address: order.address,
    city: order.deliveryFee.city,
    notes: order.notes || "",
    deliveryFee: order.deliveryFeeAmount,
  })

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
      customPrice: item.price,
      sellingPrice: item.price, // Add this for compatibility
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

  const [isProductsVisible, setIsProductsVisible] = React.useState(true)
  const [orderNotes, setOrderNotes] = React.useState(order.notes || "")
  const [isSavingOrder, setIsSavingOrder] = React.useState(false)

  // Product selection state
  const [activeTab, setActiveTab] = React.useState<"scanner" | "manual">(
    isSellerContext ? "manual" : "scanner"
  )
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  // Derived state
  const isCustomerInfoComplete =
    customerInfo &&
    customerInfo.name &&
    customerInfo.phone &&
    customerInfo.address &&
    customerInfo.city
  const totalItems = cartItems
    .filter((item) => !item.isRemoved)
    .reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = cartItems
    .filter((item) => !item.isRemoved)
    .reduce((sum, item) => sum + item.customPrice * item.quantity, 0)

  // Convert cart items to OrderCartItem format for compatibility with order creation components
  const orderCartItems = React.useMemo(() => {
    return cartItems
      .filter((item) => !item.isRemoved)
      .map((item) => ({
        id: item.id,
        productId: item.productId,
        variantAssignmentId: item.variantAssignmentId,
        warehouseStockId: item.warehouseStockId,
        productName: item.productName,
        variantDetails: item.variantDetails,
        productCode: item.productCode,
        buyPrice: item.customPrice, // Use custom price as buy price for compatibility
        sellingPrice: item.sellingPrice,
        customPrice: item.customPrice,
        quantity: item.quantity,
        availableStock: item.availableStock,
        imageUrl: item.imageUrl,
        addedAt: item.addedAt,
        addMethod: (item.addMethod === "EXISTING"
          ? "MANUAL"
          : item.addMethod) as "SCANNER" | "MANUAL",
      }))
  }, [cartItems])

  // Check if there are changes
  const hasChanges = React.useMemo(() => {
    // Check cart changes
    const cartHasChanges =
      cartItems.some((item) => item.isModified || item.isRemoved) ||
      cartItems.some((item) => !item.isExisting)

    // Check customer info changes
    const customerHasChanges =
      customerInfo &&
      (customerInfo.name !== (order.customer.name || "") ||
        customerInfo.phone !== order.customer.phone ||
        customerInfo.address !== order.address ||
        customerInfo.notes !== (order.notes || ""))

    // Check notes changes
    const notesHasChanges = orderNotes !== (order.notes || "")

    return cartHasChanges || customerHasChanges || notesHasChanges
  }, [cartItems, customerInfo, orderNotes, order])

  // Handle customer info completion - FIXED to prevent infinite loops
  const handleCustomerInfoComplete = React.useCallback(
    async (info: CustomerInfo) => {
      console.log("handleCustomerInfoComplete called with:", info)
      setCustomerInfo(info)
    },
    []
  )

  // Handle adding item to cart
  const handleAddToCart = React.useCallback((item: any) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (cartItem) =>
          !cartItem.isRemoved &&
          cartItem.variantAssignmentId === item.variantAssignmentId
      )

      if (existingIndex >= 0) {
        // Update existing item
        const updated = [...prev]
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + item.quantity,
          customPrice: item.customPrice || updated[existingIndex].customPrice,
          isModified: true,
        }
        return updated
      } else {
        // Add new item
        const newCartItem = {
          id: `new-${Date.now()}-${Math.random()}`,
          orderItemId: undefined,
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          productName: item.productName,
          variantDetails: item.variantDetails,
          productCode: item.productCode,
          customPrice: item.customPrice || item.sellingPrice,
          sellingPrice: item.sellingPrice || item.customPrice,
          quantity: item.quantity,
          availableStock: item.availableStock,
          imageUrl: item.imageUrl,
          addedAt: new Date(),
          addMethod: item.addMethod || ("MANUAL" as const),
          isExisting: false,
          isModified: false,
          isRemoved: false,
        }
        return [...prev, newCartItem]
      }
    })

    toast.success(`Added ${item.productName} to cart`)
  }, [])

  // Handle removing item from cart
  const handleRemoveFromCart = React.useCallback((itemId: string) => {
    setCartItems((prev) => {
      return prev
        .map((item) => {
          if (item.id === itemId) {
            if (item.isExisting) {
              // Mark existing items as removed
              return {
                ...item,
                isRemoved: true,
                isModified: true,
              }
            } else {
              // Remove new items completely
              return null
            }
          }
          return item
        })
        .filter(Boolean) as any[]
    })

    toast.success("Item removed from cart")
  }, [])

  // Handle updating cart item
  const handleUpdateCartItem = React.useCallback(
    (itemId: string, updates: any) => {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, ...updates, isModified: true } : item
        )
      )
    },
    []
  )

  // Handle updating cart item price
  const handleUpdatePrice = React.useCallback(
    (itemId: string, price: number) => {
      setCartItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? { ...item, customPrice: price, isModified: true }
            : item
        )
      )
    },
    []
  )

  // Handle saving order
  const handleSaveOrder = async () => {
    if (
      !customerInfo ||
      cartItems.filter((item) => !item.isRemoved).length === 0
    ) {
      toast.error(
        "Please complete all required fields before saving the order."
      )
      return
    }

    setIsSavingOrder(true)
    try {
      // Get delivery fee for the selected city
      const deliveryResult = await calculateDeliveryFee(
        order.fulfillmentWarehouseId,
        customerInfo.city
      )

      if (!deliveryResult) {
        toast.error("Could not calculate delivery fee for selected city")
        setIsSavingOrder(false)
        return
      }

      // Prepare data for the edit order action
      const activeItems = cartItems.filter((item) => !item.isRemoved)
      const existingItems = activeItems.filter(
        (item) => item.isExisting && item.isModified
      )
      const newItems = activeItems.filter((item) => !item.isExisting)
      const removedItems = cartItems.filter((item) => item.isRemoved)

      const editData = {
        id: orderId,
        customerId: order.customerId,
        customerInfo: {
          name: customerInfo.name,
          phone: customerInfo.phone,
          address: customerInfo.address,
          city: customerInfo.city,
          notes: customerInfo.notes || "",
        },
        existingItems: existingItems.map((item) => ({
          id: item.orderItemId,
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          price: item.customPrice,
          totalPrice: item.customPrice * item.quantity,
        })),
        newItems: newItems.map((item) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          price: item.customPrice,
        })),
        removedItemIds: removedItems
          .map((item) => item.orderItemId)
          .filter(Boolean),
        deliveryFeeId: deliveryResult.deliveryFeeId,
        deliveryFeeAmount: deliveryResult.fee,
        paymentMethod: order.paymentMethod,
        status: order.status as "NOT_CONFIRMED" | "CONFIRMED" | "PROCESSING",
        paymentStatus: order.paymentStatus,
        notes: orderNotes,
      }

      const result = await editOrder(editData)

      if (result.success) {
        toast.success(result.message || "Order updated successfully")
        // Redirect based on order status
        if (order.status === "PROCESSING") {
          router.push(`${basePath}/orders/processing`)
        } else {
          router.push(`${basePath}/orders/new-orders`)
        }
      } else {
        toast.error(result.error || "Failed to update order")
      }
    } catch (error) {
      console.error("Error saving order changes:", error)
      toast.error("An error occurred while saving changes")
    } finally {
      setIsSavingOrder(false)
    }
  }

  // Handle item scanned
  const handleItemScanned = (item: any) => {
    handleAddToCart(item)
  }

  // Handle viewing product details
  const handleViewProductDetails = (productId: number) => {
    setSelectedProductId(productId)
    setIsProductDialogOpen(true)
  }

  // Handle closing product dialog
  const handleCloseProductDialog = () => {
    setSelectedProductId(null)
    setIsProductDialogOpen(false)
  }

  // Fix tabs onChange type issue
  const handleTabChange = (value: string) => {
    if (value === "scanner" || value === "manual") {
      setActiveTab(value)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {/* Main Content */}
        <div className="space-y-6">
          {/* Warehouse Information (Read-only) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Fulfillment Warehouse
                <Badge variant="secondary" className="ml-auto">
                  Fixed
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium">
                      {order.fulfillmentWarehouse.name}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {order.fulfillmentWarehouse.address},{" "}
                      {order.fulfillmentWarehouse.city}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline">Active</Badge>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4" />
                <span>Warehouse cannot be changed during order editing</span>
              </div>
            </CardContent>
          </Card>

          {/* Step 2: Customer Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Customer Information
                {isCustomerInfoComplete && (
                  <Badge variant="secondary" className="ml-auto">
                    Complete
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CustomerInfoForm
                warehouseId={order.fulfillmentWarehouseId}
                onCustomerInfoComplete={handleCustomerInfoComplete}
                disabled={false}
                initialData={initialCustomerDataRef.current}
              />
            </CardContent>
          </Card>

          {/* Step 3: Product Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Select Products
                {cartItems.filter((item) => !item.isRemoved).length > 0 && (
                  <Badge variant="secondary" className="ml-auto">
                    {totalItems} items
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {isSellerContext
                    ? "Browse products to modify the order"
                    : "Scan QR codes or manually browse products to modify the order"}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsProductsVisible(!isProductsVisible)}
                  className="flex items-center gap-2"
                >
                  {isProductsVisible ? (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Hide Products
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4" />
                      Show Products
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            {isProductsVisible && (
              <CardContent>
                {isSellerContext ? (
                  // Seller context: Show only manual selection without tabs
                  <OrderProductGrid
                    warehouseId={order.fulfillmentWarehouseId}
                    cartItems={orderCartItems}
                    onViewProductDetails={handleViewProductDetails}
                  />
                ) : (
                  // Admin/Warehouse context: Show tabs with scanner and manual selection
                  <Tabs
                    value={activeTab}
                    onValueChange={handleTabChange}
                    className="w-full"
                  >
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger
                        value="scanner"
                        className="flex items-center gap-2"
                      >
                        <Scan className="h-4 w-4" />
                        QR Scanner
                      </TabsTrigger>
                      <TabsTrigger
                        value="manual"
                        className="flex items-center gap-2"
                      >
                        <Grid3X3 className="h-4 w-4" />
                        Manual Selection
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="scanner" className="mt-6">
                      <OrderQRScanner
                        warehouseId={order.fulfillmentWarehouseId}
                        onItemScanned={handleItemScanned}
                        cartItems={orderCartItems}
                        isProcessing={false}
                      />
                    </TabsContent>

                    <TabsContent value="manual" className="mt-6">
                      <OrderProductGrid
                        warehouseId={order.fulfillmentWarehouseId}
                        cartItems={orderCartItems}
                        onViewProductDetails={handleViewProductDetails}
                      />
                    </TabsContent>
                  </Tabs>
                )}

                {/* Product Details Dialog */}
                <OrderProductDialog
                  productId={selectedProductId}
                  warehouseId={order.fulfillmentWarehouseId}
                  isOpen={isProductDialogOpen}
                  onClose={handleCloseProductDialog}
                  cartItems={orderCartItems}
                  onAddToCart={handleAddToCart}
                />
              </CardContent>
            )}
          </Card>

          {/* Step 4: Order Cart */}
          {cartItems.filter((item) => !item.isRemoved).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  Order Items
                  <Badge variant="secondary" className="ml-auto">
                    {totalItems} items
                  </Badge>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Review and adjust order items, quantities, and prices
                </p>
              </CardHeader>
              <CardContent>
                <EditOrderCartTable
                  items={cartItems}
                  onUpdateQuantity={(itemId, quantity) =>
                    handleUpdateCartItem(itemId, { quantity })
                  }
                  onUpdatePrice={handleUpdatePrice}
                  onRemoveItem={handleRemoveFromCart}
                />
              </CardContent>
            </Card>
          )}

          {/* Step 5: Order Notes */}
          {cartItems.filter((item) => !item.isRemoved).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Order Notes</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Add any special notes for this order
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <OrderNotesForm value={orderNotes} onChange={setOrderNotes} />

                <Button
                  onClick={handleSaveOrder}
                  disabled={
                    isSavingOrder ||
                    cartItems.filter((item) => !item.isRemoved).length === 0
                  }
                  className="w-full"
                  size="lg"
                >
                  {isSavingOrder
                    ? "Saving Changes..."
                    : `Save Order Changes (${formatPrice(totalValue)})`}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Order Summary Section - Moved to Bottom */}
        {cartItems.filter((item) => !item.isRemoved).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Order Summary
                {hasChanges && (
                  <Badge
                    variant="outline"
                    className="ml-auto text-amber-600 border-amber-200"
                  >
                    Changes Pending
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Order Info */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Order Details</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Warehouse:</span>
                      <span className="font-medium">
                        {order.fulfillmentWarehouse.name}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Customer:</span>
                      <span className="font-medium">
                        {customerInfo?.name || "Not entered"}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">City:</span>
                      <span className="font-medium">
                        {customerInfo?.city || "Not selected"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Order Changes */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Changes</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Original Items:
                      </span>
                      <span className="font-medium">
                        {order.orderItems.length}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Modified:</span>
                      <span className="font-medium text-amber-600">
                        {
                          cartItems.filter(
                            (item) => item.isModified && !item.isRemoved
                          ).length
                        }
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Removed:</span>
                      <span className="font-medium text-red-600">
                        {cartItems.filter((item) => item.isRemoved).length}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">New:</span>
                      <span className="font-medium text-green-600">
                        {cartItems.filter((item) => !item.isExisting).length}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Order Totals */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Totals</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Items:</span>
                      <span className="font-medium">{totalItems}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Delivery:</span>
                      <span className="font-medium">
                        {formatPrice(customerInfo?.deliveryFee || 0)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-lg">
                      <span>Total:</span>
                      <span>{formatPrice(totalValue)}</span>
                    </div>
                  </div>
                </div>

                {/* Cart Items Preview */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Items in Cart</h4>
                  <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto">
                    {orderCartItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center p-2 bg-muted/50 rounded text-sm"
                      >
                        <div>
                          <span className="font-medium">{item.quantity}×</span>{" "}
                          {item.productName}
                          {cartItems.find((ci) => ci.id === item.id)
                            ?.isModified && (
                            <Badge
                              variant="outline"
                              className="ml-2 text-xs text-amber-600"
                            >
                              Modified
                            </Badge>
                          )}
                          {!cartItems.find((ci) => ci.id === item.id)
                            ?.isExisting && (
                            <Badge
                              variant="outline"
                              className="ml-2 text-xs text-green-600"
                            >
                              New
                            </Badge>
                          )}
                        </div>
                        <span className="font-medium">
                          {formatPrice(item.customPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
