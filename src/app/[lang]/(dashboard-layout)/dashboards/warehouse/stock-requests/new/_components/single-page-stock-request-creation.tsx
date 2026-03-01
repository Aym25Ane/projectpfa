"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { Eye, EyeOff, Package, ShoppingCart } from "lucide-react"

import type { LocaleType } from "@/types"
import type {
  StockRequestCartItem,
  StockSource,
  WarehouseForStockRequest,
} from "../types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { toast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { createStockRequest } from "../_lib/actions"
import { SourceSelector } from "./source-selector"
import { StockRequestCartTable } from "./stock-request-cart-table"
import { StockRequestProductDialog } from "./stock-request-product-dialog"
import { StockRequestProductGrid } from "./stock-request-product-grid"

interface SinglePageStockRequestCreationProps {
  availableSources: StockSource[]
  currentWarehouse: WarehouseForStockRequest
}

export function SinglePageStockRequestCreation({
  availableSources,
  currentWarehouse,
}: SinglePageStockRequestCreationProps) {
  const router = useRouter()
  const params = useParams()
  const locale = params.lang as LocaleType

  // State
  const [selectedSourceType, setSelectedSourceType] = React.useState<
    "MAIN_STOCK" | "WAREHOUSE"
  >()
  const [selectedSourceWarehouseId, setSelectedSourceWarehouseId] =
    React.useState<number>()
  const [cartItems, setCartItems] = React.useState<StockRequestCartItem[]>([])
  const [isProductsVisible, setIsProductsVisible] = React.useState(false)
  const [priority, setPriority] = React.useState<
    "LOW" | "NORMAL" | "HIGH" | "URGENT"
  >("NORMAL")
  const [notes, setNotes] = React.useState("")
  const [isCreatingRequest, setIsCreatingRequest] = React.useState(false)

  // Product selection state
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  // Derived state
  const isSourceSelected =
    selectedSourceType &&
    (selectedSourceType === "MAIN_STOCK" ||
      (selectedSourceType === "WAREHOUSE" && selectedSourceWarehouseId))
  const totalItems = cartItems.reduce(
    (sum, item) => sum + item.requestedQuantity,
    0
  )
  const selectedSource = availableSources.find(
    (source) =>
      source.type === selectedSourceType &&
      (selectedSourceType === "MAIN_STOCK" ||
        source.id === selectedSourceWarehouseId)
  )

  // Show products automatically when source is selected (only once)
  const [hasAutoShown, setHasAutoShown] = React.useState(false)
  React.useEffect(() => {
    if (isSourceSelected && !isProductsVisible && !hasAutoShown) {
      setIsProductsVisible(true)
      setHasAutoShown(true)
    }
  }, [isSourceSelected, isProductsVisible, hasAutoShown])

  // Handle source selection
  const handleSourceSelect = (
    sourceType: "MAIN_STOCK" | "WAREHOUSE",
    sourceWarehouseId?: number
  ) => {
    setSelectedSourceType(sourceType)
    setSelectedSourceWarehouseId(sourceWarehouseId)
    // Clear cart when source changes
    setCartItems([])
    setHasAutoShown(false)
  }

  // Handle adding item to cart
  const handleAddToCart = (item: StockRequestCartItem) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (cartItem) => cartItem.variantAssignmentId === item.variantAssignmentId
      )

      if (existingIndex >= 0) {
        // Update existing item
        const updated = [...prev]
        updated[existingIndex] = {
          ...updated[existingIndex],
          requestedQuantity:
            updated[existingIndex].requestedQuantity + item.requestedQuantity,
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
    updates: Partial<StockRequestCartItem>
  ) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.variantAssignmentId === variantAssignmentId
          ? { ...item, ...updates }
          : item
      )
    )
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

  // Handle creating stock request
  const handleCreateStockRequest = async () => {
    if (!selectedSourceType || cartItems.length === 0) {
      toast({
        title: "Missing Information",
        description:
          "Please select a source and add items before creating the request.",
        variant: "destructive",
      })
      return
    }

    setIsCreatingRequest(true)
    try {
      const requestData = {
        sourceType: selectedSourceType,
        sourceWarehouseId: selectedSourceWarehouseId,
        priority,
        items: cartItems.map((item) => ({
          productVariantAssignmentId: item.variantAssignmentId,
          requestedQuantity: item.requestedQuantity,
        })),
        notes: notes || undefined,
      }

      const result = await createStockRequest(requestData)

      if (result.success) {
        toast({
          title: "Stock Request Created Successfully",
          description: `Request ${result.requestNumber} has been created with ${result.totalItems} items.`,
        })

        // Redirect to stock requests list
        router.push(
          ensureLocalizedPathname(
            "/dashboards/warehouse/stock-requests",
            locale
          )
        )
      } else {
        throw new Error(result.error || "Failed to create stock request")
      }
    } catch (error) {
      console.error("Failed to create stock request:", error)
      toast({
        title: "Request Creation Failed",
        description:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsCreatingRequest(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {/* Main Content */}
        <div className="space-y-6">
          {/* Step 1: Source Selection */}
          <SourceSelector
            availableSources={availableSources}
            selectedSourceType={selectedSourceType}
            selectedSourceWarehouseId={selectedSourceWarehouseId}
            onSelect={handleSourceSelect}
          />

          {/* Step 2: Product Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                2. Select Products
                {cartItems.length > 0 && (
                  <Badge variant="secondary" className="ml-auto">
                    {totalItems} items
                  </Badge>
                )}
              </CardTitle>
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Browse and add products to your stock request
                </p>
                {isSourceSelected && (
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
            {isSourceSelected && isProductsVisible && (
              <CardContent>
                <StockRequestProductGrid
                  sourceType={selectedSourceType!}
                  sourceWarehouseId={selectedSourceWarehouseId}
                  cartItems={cartItems}
                  onViewProductDetails={handleViewProductDetails}
                />

                {/* Product Details Dialog */}
                <StockRequestProductDialog
                  productId={selectedProductId}
                  sourceType={selectedSourceType!}
                  sourceWarehouseId={selectedSourceWarehouseId}
                  isOpen={isProductDialogOpen}
                  onClose={handleCloseProductDialog}
                  cartItems={cartItems}
                  onAddToCart={handleAddToCart}
                />
              </CardContent>
            )}
            {!isSourceSelected && (
              <CardContent>
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Select a stock source to browse available products</p>
                </div>
              </CardContent>
            )}
          </Card>

          {/* Step 3: Request Cart */}
          {cartItems.length > 0 && (
            <StockRequestCartTable
              items={cartItems}
              onRemoveItem={handleRemoveFromCart}
              onUpdateItem={handleUpdateCartItem}
            />
          )}

          {/* Step 4: Request Details */}
          {cartItems.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>3. Request Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Priority Selection */}
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority Level</Label>
                  <Select
                    value={priority}
                    onValueChange={(value: any) => setPriority(value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select priority level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">
                        Low - Regular restocking
                      </SelectItem>
                      <SelectItem value="NORMAL">
                        Normal - Standard priority
                      </SelectItem>
                      <SelectItem value="HIGH">
                        High - Urgent business needs
                      </SelectItem>
                      <SelectItem value="URGENT">
                        Urgent - Critical shortage
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <Label htmlFor="notes">Request Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add any additional details about your request..."
                    rows={3}
                  />
                </div>

                {/* Submit Button */}
                <Button
                  onClick={handleCreateStockRequest}
                  disabled={isCreatingRequest || cartItems.length === 0}
                  className="w-full"
                  size="lg"
                >
                  {isCreatingRequest
                    ? "Creating Request..."
                    : `Create Stock Request (${totalItems} items)`}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Request Summary */}
        {cartItems.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Request Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Request Info */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Request Details</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Requesting Warehouse:
                      </span>
                      <span className="font-medium">
                        {currentWarehouse.name}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Source:</span>
                      <span className="font-medium">
                        {selectedSource?.name || "Not selected"}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Priority:</span>
                      <Badge
                        variant={
                          priority === "URGENT"
                            ? "destructive"
                            : priority === "HIGH"
                              ? "default"
                              : priority === "NORMAL"
                                ? "secondary"
                                : "outline"
                        }
                      >
                        {priority}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Request Totals */}
                <div className="space-y-3">
                  <h4 className="font-medium text-sm">Totals</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Total Items:
                      </span>
                      <span className="font-medium">{totalItems}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">
                        Product Types:
                      </span>
                      <span className="font-medium">{cartItems.length}</span>
                    </div>
                  </div>
                </div>

                {/* Cart Items Preview */}
                <div className="space-y-3 md:col-span-2">
                  <h4 className="font-medium text-sm">Items in Request</h4>
                  <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto">
                    {cartItems.slice(0, 3).map((item) => (
                      <div
                        key={item.variantAssignmentId}
                        className="flex justify-between items-center p-2 bg-muted/50 rounded text-sm"
                      >
                        <div>
                          <span className="font-medium">
                            {item.requestedQuantity}×
                          </span>{" "}
                          {item.productName}
                        </div>
                        <span className="text-muted-foreground">
                          {item.variantDetails}
                        </span>
                      </div>
                    ))}
                    {cartItems.length > 3 && (
                      <div className="text-center text-sm text-muted-foreground">
                        +{cartItems.length - 3} more items...
                      </div>
                    )}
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
