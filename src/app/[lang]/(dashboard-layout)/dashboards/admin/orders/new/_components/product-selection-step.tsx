"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Scan, Package, ShoppingCart, ArrowLeft, ArrowRight } from "lucide-react"

import type { WarehouseForOrder, OrderCartItem } from "../types"
import { OrderQRScanner } from "./order-qr-scanner"
import { OrderProductGrid } from "./order-product-grid"
import { OrderProductDialog } from "./order-product-dialog"
import { OrderCart } from "./order-cart"

interface ProductSelectionStepProps {
  warehouseId: number
  warehouse: WarehouseForOrder
  mode: 'scanner' | 'manual'
}

export function ProductSelectionStep({ 
  warehouseId, 
  warehouse, 
  mode 
}: ProductSelectionStepProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  // Cart state
  const [cartItems, setCartItems] = React.useState<OrderCartItem[]>([])
  const [isProcessing,] = React.useState(false)
  
  // Dialog state
  const [selectedProductId, setSelectedProductId] = React.useState<number | null>(null)
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)

  // Calculate cart totals
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = cartItems.reduce((sum, item) => sum + (item.sellingPrice * item.quantity), 0)

  // Handle adding items to cart
  const handleAddToCart = React.useCallback((item: OrderCartItem, isDuplicate: boolean) => {
    setCartItems(prevItems => {
      if (isDuplicate) {
        // Update existing item quantity
        return prevItems.map(cartItem => 
          cartItem.variantAssignmentId === item.variantAssignmentId
            ? { ...cartItem, quantity: cartItem.quantity + item.quantity }
            : cartItem
        )
      } else {
        // Add new item
        return [...prevItems, item]
      }
    })
  }, [])

  // Handle removing items from cart
  const handleRemoveFromCart = React.useCallback((variantAssignmentId: number) => {
    setCartItems(prevItems => 
      prevItems.filter(item => item.variantAssignmentId !== variantAssignmentId)
    )
  }, [])

  // Handle updating item quantities
  const handleUpdateQuantity = React.useCallback((variantAssignmentId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      handleRemoveFromCart(variantAssignmentId)
      return
    }

    setCartItems(prevItems => 
      prevItems.map(item => 
        item.variantAssignmentId === variantAssignmentId
          ? { ...item, quantity: newQuantity }
          : item
      )
    )
  }, [handleRemoveFromCart])

  // Handle viewing product details
  const handleViewProductDetails = React.useCallback((productId: number) => {
    setSelectedProductId(productId)
    setIsDialogOpen(true)
  }, [])

  // Handle closing dialog
  const handleCloseDialog = React.useCallback(() => {
    setIsDialogOpen(false)
    setSelectedProductId(null)
  }, [])

  // Handle mode change
  const handleModeChange = (newMode: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('mode', newMode)
    router.push(`?${params.toString()}`)
  }

  // Navigate to previous step
  const handlePreviousStep = () => {
    router.push('/dashboards/admin/orders/new?step=1')
  }

  // Navigate to next step
  const handleNextStep = () => {
    if (cartItems.length === 0) {
      return
    }
    
    const params = new URLSearchParams(searchParams.toString())
    params.set('step', '3')
    // Store cart items in session storage for the next step
    sessionStorage.setItem('orderCartItems', JSON.stringify(cartItems))
    router.push(`?${params.toString()}`)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Add Products to Order
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Warehouse: <span className="font-medium">{warehouse.name}</span> • {warehouse.city}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {warehouse.totalProducts} products available
              </Badge>
              {totalItems > 0 && (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <ShoppingCart className="h-3 w-3" />
                  {totalItems} items • ${totalValue.toFixed(2)}
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Main Content */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Product Selection */}
        <div className="lg:col-span-2 space-y-6">
          <Tabs value={mode} onValueChange={handleModeChange}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="scanner" className="flex items-center gap-2">
                <Scan className="h-4 w-4" />
                QR Scanner
              </TabsTrigger>
              <TabsTrigger value="manual" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Manual Selection
              </TabsTrigger>
            </TabsList>

            <TabsContent value="scanner" className="space-y-4">
              <OrderQRScanner
                warehouseId={warehouseId}
                onItemScanned={handleAddToCart}
                cartItems={cartItems}
                isProcessing={isProcessing}
              />
            </TabsContent>

            <TabsContent value="manual" className="space-y-4">
              <OrderProductGrid
                warehouseId={warehouseId}
                onViewProductDetails={handleViewProductDetails}
                cartItems={cartItems}
              />
            </TabsContent>
          </Tabs>
        </div>

        {/* Order Cart */}
        <div className="lg:col-span-1">
          <OrderCart
            items={cartItems}
            totalItems={totalItems}
            totalValue={totalValue}
            warehouseName={warehouse.name}
            onRemoveItem={handleRemoveFromCart}
            onUpdateQuantity={handleUpdateQuantity}
          />
        </div>
      </div>

      {/* Navigation */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <Button 
              variant="outline" 
              onClick={handlePreviousStep}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Warehouse
            </Button>

            <div className="text-sm text-muted-foreground">
              {cartItems.length === 0 
                ? "Add products to continue" 
                : `${totalItems} items ready`
              }
            </div>

            <Button 
              onClick={handleNextStep}
              disabled={cartItems.length === 0}
              className="flex items-center gap-2"
            >
              Continue to Customer Info
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Product Details Dialog */}
      <OrderProductDialog
        productId={selectedProductId}
        warehouseId={warehouseId}
        isOpen={isDialogOpen}
        onClose={handleCloseDialog}
        cartItems={cartItems}
        onAddToCart={handleAddToCart}
      />
    </div>
  )
}
