"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Grid3X3,
  Package,
  Scan,
  ShoppingCart,
  User,
} from "lucide-react"

import type { CustomerInfo, OrderCartItem, WarehouseForOrder } from "../types"

import { cn } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createOrder } from "../_lib/actions"
import { CustomerInfoForm } from "./customer-info-form"
import { OrderCartTable } from "./order-cart-table"
import { OrderNotesForm } from "./order-notes-form"
import { OrderProductDialog } from "./order-product-dialog"
import { OrderProductGrid } from "./order-product-grid"
import { OrderQRScanner } from "./order-qr-scanner"
import { WarehouseSelector } from "./warehouse-selector"

interface SinglePageOrderCreationProps {
  warehouses: WarehouseForOrder[]
  redirectUrl?: string
}

export function SinglePageOrderCreation({
  warehouses,
  redirectUrl = "/dashboards/admin/orders/new-orders",
}: SinglePageOrderCreationProps) {
  const route = useRouter()
  // State
  const [selectedWarehouseId, setSelectedWarehouseId] = React.useState<number>()
  const [customerInfo, setCustomerInfo] = React.useState<CustomerInfo | null>(
    null
  )
  const [cartItems, setCartItems] = React.useState<OrderCartItem[]>([])
  const [isProductsVisible, setIsProductsVisible] = React.useState(false)
  const [orderNotes, setOrderNotes] = React.useState("")
  const [isConfirmed, setIsConfirmed] = React.useState(false)
  const [isCreatingOrder, setIsCreatingOrder] = React.useState(false)

  // Product selection state
  const [activeTab, setActiveTab] = React.useState<"scanner" | "manual">(
    "scanner"
  )
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  // Set first warehouse as default
  React.useEffect(() => {
    if (warehouses.length > 0 && !selectedWarehouseId) {
      setSelectedWarehouseId(warehouses[0].id)
    }
  }, [warehouses, selectedWarehouseId])

  // Derived state
  const selectedWarehouse = selectedWarehouseId
    ? warehouses.find((w) => w.id === selectedWarehouseId)
    : undefined
  const isCustomerInfoComplete =
    customerInfo &&
    customerInfo.name &&
    customerInfo.phone &&
    customerInfo.address &&
    customerInfo.city
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = cartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const deliveryFee = customerInfo?.deliveryFee || 0
  const finalTotal = totalValue

  // Calculate seller profit: SUM(price_perUnit * quantity) - SUM(sellingPrice * quantity) - deliveryFee
  const totalCostPrice = cartItems.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  )
  const totalSellingPrice = cartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const sellerProfit = totalSellingPrice - totalCostPrice - deliveryFee

  // Can show products only after warehouse and customer info are complete
  const canShowProducts = selectedWarehouseId && isCustomerInfoComplete

  // Show products automatically when conditions are met (only once)
  const [hasAutoShown, setHasAutoShown] = React.useState(false)
  React.useEffect(() => {
    if (canShowProducts && !isProductsVisible && !hasAutoShown) {
      setIsProductsVisible(true)
      setHasAutoShown(true)
    }
  }, [canShowProducts, isProductsVisible, hasAutoShown])

  // Handle warehouse selection
  const handleWarehouseSelect = (warehouseId: number) => {
    setSelectedWarehouseId(warehouseId)
    // Clear cart when warehouse changes
    setCartItems([])
  }

  // Handle customer info completion
  const handleCustomerInfoComplete = React.useCallback((info: CustomerInfo) => {
    setCustomerInfo(info)
  }, [])

  // Handle adding item to cart
  const handleAddToCart = (item: OrderCartItem) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (cartItem) => cartItem.variantAssignmentId === item.variantAssignmentId
      )

      if (existingIndex >= 0) {
        // Update existing item
        const updated = [...prev]
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + item.quantity,
          customPrice: item.customPrice, // Update with new price if different
        }
        return updated
      } else {
        // Add new item
        return [...prev, item]
      }
    })
  }

  // Handle removing item from cart
  const handleRemoveFromCart = (variantAssignmentId: number) => {
    setCartItems((prev) =>
      prev.filter((item) => item.variantAssignmentId !== variantAssignmentId)
    )
  }

  // Handle updating cart item
  const handleUpdateCartItem = (
    variantAssignmentId: number,
    updates: Partial<OrderCartItem>
  ) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.variantAssignmentId === variantAssignmentId
          ? { ...item, ...updates }
          : item
      )
    )
  }

  // Handle order creation
  const handleCreateOrder = async () => {
    if (!selectedWarehouseId || !customerInfo || cartItems.length === 0) {
      toast({
        title: "Missing Information",
        description:
          "Please complete all required fields before creating the order.",
        variant: "destructive",
      })
      return
    }

    setIsCreatingOrder(true)
    try {
      // Create the order data to match the existing action schema
      const orderData = {
        warehouseId: selectedWarehouseId,
        customerId: customerInfo.id, // If existing customer
        customerInfo: {
          phone: customerInfo.phone,
          name: customerInfo.name,
          address: customerInfo.address,
          city: customerInfo.city,
          notes: customerInfo.notes,
        },
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          sellingPrice: item.customPrice, // Use the custom price set by seller
        })),
        deliveryFeeId: customerInfo.deliveryFeeId || 1, // Use delivery fee ID from customer info
        deliveryFeeAmount: customerInfo.deliveryFee || 0, // Add the calculated delivery fee amount
        paymentMethod: "CASH_ON_DELIVERY" as const, // Default for now
        status: isConfirmed
          ? ("CONFIRMED" as const)
          : ("NOT_CONFIRMED" as const), // Use the confirmation status
        notes: orderNotes || undefined,
      }

      // Call the server action
      const result = await createOrder(orderData)

      if (result.success) {
        toast({
          title: "Order Created Successfully",
          description: `Order ${result.orderNumber} has been created with ${result.totalItems} items.`,
        })
        // The action will handle the redirect
      } else {
        throw new Error(result.error || "Failed to create order")
      }

      route.push(redirectUrl)
    } catch (error) {
      console.error("Failed to create order:", error)
      toast({
        title: "Order Creation Failed",
        description:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsCreatingOrder(false)
    }
  }

  // Handle QR code scan
  const handleItemScanned = (item: OrderCartItem) => {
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
          {/* Step 1: Warehouse Selection */}

          <WarehouseSelector
            warehouses={warehouses}
            selectedWarehouseId={selectedWarehouseId}
            onSelect={handleWarehouseSelect}
          />

          {/* Step 2: Customer Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                2. Customer Information
                {isCustomerInfoComplete && (
                  <Badge variant="secondary" className="ml-auto">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Complete
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <CustomerInfoForm
                warehouseId={selectedWarehouseId}
                onCustomerInfoComplete={handleCustomerInfoComplete}
                disabled={!selectedWarehouseId}
              />
            </CardContent>
          </Card>

          {/* Step 3: Product Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                3. Select Products
                {cartItems.length > 0 && (
                  <Badge variant="secondary" className="ml-auto">
                    {totalItems} items
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Scan QR codes or manually browse products to add to the order
                </p>
                {canShowProducts && (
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
                )}
              </div>
            </CardHeader>
            {canShowProducts && isProductsVisible && (
              <CardContent>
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
                      warehouseId={selectedWarehouseId!}
                      onItemScanned={handleItemScanned}
                      cartItems={cartItems}
                      isProcessing={false}
                    />
                  </TabsContent>

                  <TabsContent value="manual" className="mt-6">
                    <OrderProductGrid
                      warehouseId={selectedWarehouseId!}
                      cartItems={cartItems}
                      onViewProductDetails={handleViewProductDetails}
                    />
                  </TabsContent>
                </Tabs>

                {/* Product Details Dialog */}
                <OrderProductDialog
                  productId={selectedProductId}
                  warehouseId={selectedWarehouseId!}
                  isOpen={isProductDialogOpen}
                  onClose={handleCloseProductDialog}
                  cartItems={cartItems}
                  onAddToCart={handleAddToCart}
                />
              </CardContent>
            )}
            {!canShowProducts && (
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>
                    Complete warehouse selection and customer information to
                    enable product selection
                  </p>
                </div>
              </CardContent>
            )}
          </Card>

          {/* Step 4: Order Cart */}
          {cartItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  4. Order Items
                  <Badge variant="secondary" className="ml-auto">
                    {totalItems} items
                  </Badge>
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Review and adjust order items, quantities, and prices
                </p>
              </CardHeader>
              <CardContent>
                <OrderCartTable
                  items={cartItems}
                  deliveryFee={customerInfo?.deliveryFee || 0}
                  onRemoveItem={handleRemoveFromCart}
                  onUpdateItem={handleUpdateCartItem}
                />
              </CardContent>
            </Card>
          )}

          {/* Step 5: Order Notes & Status */}
          {cartItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>5. Order Notes & Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <OrderNotesForm value={orderNotes} onChange={setOrderNotes} />

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="confirm-order"
                    checked={isConfirmed}
                    onCheckedChange={(checked) =>
                      setIsConfirmed(checked === true)
                    }
                  />
                  <label
                    htmlFor="confirm-order"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    confirmed
                  </label>
                </div>

                <Button
                  onClick={handleCreateOrder}
                  disabled={isCreatingOrder || cartItems.length === 0}
                  className="w-full"
                  size="lg"
                >
                  {isCreatingOrder
                    ? "Creating Order..."
                    : `Create Order (${finalTotal.toFixed(2)} DH)`}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Order Summary Section - Moved to Bottom */}
        {cartItems.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Order Summary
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
                        {selectedWarehouse?.name || "Not selected"}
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

                {/* Order Totals */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Totals</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Items:</span>
                      <span className="font-medium">{totalItems}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Delivery Fee:
                      </span>
                      <span className="font-medium">
                        {deliveryFee.toFixed(2)} DH
                      </span>
                    </div>
                    <div className="flex justify-between font-medium text-lg">
                      <span>Total:</span>
                      <span>{finalTotal.toFixed(2)} DH</span>
                    </div>
                  </div>
                </div>

                {/* Seller Profit Analysis */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Seller Profit</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Cost Price:</span>
                      <span className="font-medium">
                        {totalCostPrice.toFixed(2)} DH
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Selling Price:
                      </span>
                      <span className="font-medium">
                        {totalSellingPrice.toFixed(2)} DH
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Delivery Cost:
                      </span>
                      <span className="font-medium">
                        {deliveryFee.toFixed(2)} DH
                      </span>
                    </div>
                    <div
                      className={cn(
                        "flex justify-between font-medium text-lg",
                        sellerProfit >= 0 ? "text-green-600" : "text-red-600"
                      )}
                    >
                      <span>Profit:</span>
                      <span>
                        {sellerProfit >= 0 ? "+" : ""}
                        {sellerProfit.toFixed(2)} DH
                      </span>
                    </div>
                  </div>
                </div>

                {/* Cart Items Preview */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Items in Cart</h4>
                  <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto">
                    {cartItems.map((item) => (
                      <div
                        key={item.variantAssignmentId}
                        className="flex justify-between items-center p-2 bg-muted/50 rounded text-sm"
                      >
                        <div>
                          <span className="font-medium">{item.quantity}×</span>{" "}
                          {item.productName}
                        </div>
                        <span className="font-medium">
                          {(item.customPrice * item.quantity).toFixed(2)} DH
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
