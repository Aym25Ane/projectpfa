"use client"

import * as React from "react"
import { useState } from "react"
import { Loader2, Package2, TrendingUp, AlertTriangle, Plus, ShoppingCart } from "lucide-react"
import Image from "next/image"
import { toast } from "sonner"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { getProductVariantsForOrder } from "../_lib/queries"
import { addManualOrderItems } from "../_lib/actions"
import type { OrderCartItem } from "../types"

interface OrderProductDialogProps {
  productId: number | null
  warehouseId: number
  isOpen: boolean
  onClose: () => void
  cartItems: OrderCartItem[]
  onAddToCart: (item: OrderCartItem, isExisting: boolean) => void
}

export function OrderProductDialog({ 
  productId, 
  warehouseId, 
  isOpen, 
  onClose,
  cartItems,
  onAddToCart
}: OrderProductDialogProps) {
  const [productData, setProductData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, setAddingVariant] = useState<number | null>(null)
  const [addingVariants, setAddingVariants] = useState<Set<number>>(new Set())

  const fetchProductData = React.useCallback(async () => {
    if (!productId) return

    setLoading(true)
    setError(null)
    
    try {
      const data = await getProductVariantsForOrder(productId, warehouseId)
      
      if (data) {
        setProductData(data)
      } else {
        setError("Product not found in this warehouse")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load product data")
    } finally {
      setLoading(false)
    }
  }, [warehouseId, productId])

  React.useEffect(() => {
    if (isOpen && productId) {
      fetchProductData()
    } else {
      setProductData(null)
      setError(null)
    }
  }, [isOpen, productId, fetchProductData])

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount)
  }

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-US').format(num)
  }

  const getVariantCartQuantity = (variantAssignmentId: number) => {
    const cartItem = cartItems.find(item => item.variantAssignmentId === variantAssignmentId)
    return cartItem?.quantity || 0
  }

  const handleAddVariant = async (variant: any) => {
    if (!productData) return

    // Prevent multiple simultaneous calls for the same variant
    if (addingVariants.has(variant.variantAssignmentId)) {
      return
    }

    // Check if adding one more item would exceed available quantity
    const cartQuantity = getVariantCartQuantity(variant.variantAssignmentId)
    const availableQuantity = variant.quantity - variant.reservedQuantity
    
    if (cartQuantity >= availableQuantity) {
      toast.error(`Cannot add more items. Available: ${availableQuantity}, In cart: ${cartQuantity}`)
      return
    }

    // Add to loading set to prevent race conditions
    setAddingVariants(prev => new Set(prev).add(variant.variantAssignmentId))
    setAddingVariant(variant.variantAssignmentId)
    
    try {
      const result = await addManualOrderItems([{
        productId: productData.id,
        variantAssignmentId: variant.variantAssignmentId,
        warehouseStockId: variant.warehouseStockId,
        quantity: 1,
      }], warehouseId)

      if (result.success && result.items) {
        const item = result.items[0]
        
        // Check if item already exists in cart
        const existingItem = cartItems.find(cartItem => 
          cartItem.variantAssignmentId === variant.variantAssignmentId
        )

        onAddToCart(item, !!existingItem)
        toast.success(`Added ${productData.name} to cart`)
      } else {
        toast.error(result.error || "Failed to add item")
      }
    } catch (error) {
      console.error("Failed to add product:", error)
      toast.error("Failed to add product to cart")
    } finally {
      // Remove from loading set and clear individual loading state
      setAddingVariants(prev => {
        const newSet = new Set(prev)
        newSet.delete(variant.variantAssignmentId)
        return newSet
      })
      setAddingVariant(null)
    }
  }

  // Simple color mapping function
  const getColorFromName = (colorName: string): string => {
    const colorMap: Record<string, string> = {
      'NOIR': '#000000',
      'VERT': '#008000', 
      'Bleu': '#0000FF',
      'Red': '#FF0000',
      'Blue': '#0000FF',
      'Green': '#008000',
      'Black': '#000000',
      'White': '#FFFFFF',
      'Yellow': '#FFFF00',
      'Purple': '#800080',
      'Orange': '#FFA500',
      'Pink': '#FFC0CB',
      'Standard': '#CCCCCC'
    }
    return colorMap[colorName] || '#CCCCCC'
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="min-w-7xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            {productData ? `${productData.name} - Select Variant to Order` : "Loading..."}
          </DialogTitle>
          <DialogDescription>
            {productData ? `Choose a variant of ${productData.code} to add to your order` : "Loading product information..."}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[70vh]">
          <div className="space-y-6">
            {loading && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            )}

            {error && (
              <Card className="border-red-200">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2 text-red-600">
                    <AlertTriangle className="h-5 w-5" />
                    <span>{error}</span>
                  </div>
                  <Button 
                    onClick={fetchProductData} 
                    variant="outline" 
                    size="sm" 
                    className="mt-4"
                  >
                    Try Again
                  </Button>
                </CardContent>
              </Card>
            )}

            {productData && (
              <>
                {/* Product Header */}
                <Card>
                  <CardContent className="pt-6">
                    <div className="flex gap-6">
                      {/* Product Image */}
                      <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0">
                        {productData.image ? (
                          <Image
                            src={productData.image}
                            alt={productData.name}
                            fill
                            className="object-cover"
                            sizes="96px"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <Package2 className="h-8 w-8 text-muted-foreground" />
                          </div>
                        )}
                      </div>

                      {/* Product Info */}
                      <div className="flex-1 space-y-2">
                        <div>
                          <h3 className="text-lg font-semibold">{productData.name}</h3>
                          <p className="text-sm text-muted-foreground">{productData.code}</p>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm">
                          <Badge variant="outline">{productData.categoryName}</Badge>
                          <span className="text-muted-foreground">
                            Price: {formatCurrency(productData.sellingPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Stock Summary */}
                <div className="grid gap-4 md:grid-cols-3">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium">Total Items</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {formatNumber(productData.totalQuantity)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        In this warehouse
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium">Available</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-600">
                        {formatNumber(productData.availableQuantity)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Ready for sale
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-medium flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" />
                        Total Value
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {formatCurrency(productData.totalQuantity * productData.sellingPrice)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Inventory valuation
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {productData.reservedQuantity > 0 && (
                  <Card className="border-orange-200">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-2 text-orange-600">
                        <AlertTriangle className="h-5 w-5" />
                        <span className="font-medium">
                          {formatNumber(productData.reservedQuantity)} items reserved
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        These items are reserved for pending orders
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Variants Matrix for Order Selection */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>Select Variant to Add to Order</span>
                      <Badge variant="outline">
                        {productData.variantCount} variants
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {productData.variants.length === 0 ? (
                      <div className="text-center py-8">
                        <Package2 className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                        <div className="text-lg font-medium mb-2">No Variants Found</div>
                        <div className="text-muted-foreground">
                          This product doesn&apos;t have any variants in this warehouse.
                        </div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        {(() => {
                          // Group variants by color for matrix display
                          const variantsByColor = productData.variants.reduce((acc: any, variant: any) => {
                            // Use colorName if available, otherwise extract from variant name
                            const colorName = variant.colorName || variant.variantName.split(' - ')[0] || "Standard"
                            
                            if (!acc[colorName]) {
                              acc[colorName] = []
                            }
                            acc[colorName].push(variant)
                            return acc
                          }, {})

                          // Get all unique sizes from variants
                          const allSizes: string[] = Array.from(
                            new Set<string>(
                              productData.variants
                                .map((v: any) => {
                                  // Use sizeName if available, otherwise extract from variant name
                                  if (v.sizeName) return v.sizeName
                                  const parts = v.variantName.split(' - ')
                                  return parts.length > 1 ? parts[1] : 'Standard'
                                })
                                .filter((s: string): s is string => Boolean(s))
                            )
                          ).sort()

                          return (
                            <Table className="border-collapse min-w-full">
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-32 sm:w-40 font-bold text-xs sm:text-sm">Color / Size</TableHead>
                                  {allSizes.map((size: string) => (
                                    <TableHead key={size} className="text-center font-bold min-w-[120px] sm:min-w-[140px] text-xs sm:text-sm">
                                      {size}
                                    </TableHead>
                                  ))}
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {Object.entries(variantsByColor).map(([colorName, variants]: [string, any]) => {
                                  return (
                                    <TableRow key={colorName}>
                                      <TableCell className="font-medium">
                                        <div className="flex items-center gap-2 sm:gap-3">
                                          <div 
                                            className="w-4 h-4 sm:w-6 sm:h-6 rounded-full border border-border flex-shrink-0"
                                            style={{ backgroundColor: getColorFromName(colorName) }}
                                          />
                                          <span className="text-xs sm:text-sm truncate">{colorName}</span>
                                        </div>
                                      </TableCell>

                                      {allSizes.map((size: string) => {
                                        const variant = variants.find(
                                          (v: any) => {
                                            // Match by sizeName if available, otherwise by variant name
                                            if (v.sizeName) return v.sizeName === size
                                            const parts = v.variantName.split(' - ')
                                            const variantSize = parts.length > 1 ? parts[1] : 'Standard'
                                            return variantSize === size
                                          }
                                        )

                                        if (!variant) {
                                          return (
                                            <TableCell key={size} className="text-center p-1 sm:p-2">
                                              <div className="text-muted-foreground text-xs sm:text-sm">—</div>
                                            </TableCell>
                                          )
                                        }

                                        const cartQuantity = getVariantCartQuantity(variant.variantAssignmentId)
                                        const isAdding = addingVariants.has(variant.variantAssignmentId)
                                        const availableQuantity = variant.quantity - variant.reservedQuantity
                                        const canAddMore = cartQuantity < availableQuantity && !isAdding

                                        return (
                                          <TableCell key={size} className="text-center p-1 sm:p-2">
                                            <div className="space-y-2">
                                              {/* Stock Information */}
                                              <div className="space-y-1">
                                                <Badge 
                                                  variant={availableQuantity > 0 ? "default" : "secondary"}
                                                  className="text-xs"
                                                >
                                                  {availableQuantity}
                                                </Badge>
                                                {variant.reservedQuantity > 0 && (
                                                  <Badge variant="outline" className="text-xs">
                                                    R: {variant.reservedQuantity}
                                                  </Badge>
                                                )}
                                                {cartQuantity > 0 && (
                                                  <Badge variant="default" className="text-xs bg-blue-500">
                                                    Cart: {cartQuantity}
                                                  </Badge>
                                                )}
                                              </div>

                                              {/* Add to Cart Button */}
                                              <Button
                                                size="sm"
                                                onClick={() => handleAddVariant(variant)}
                                                disabled={!variant.isOrderable || isAdding || !canAddMore}
                                                className="w-full text-xs"
                                                title={
                                                  !canAddMore 
                                                    ? `Cannot add more. Available: ${availableQuantity}, In cart: ${cartQuantity}`
                                                    : "Add to cart"
                                                }
                                              >
                                                {isAdding ? (
                                                  <Loader2 className="h-3 w-3 animate-spin" />
                                                ) : !canAddMore ? (
                                                  "Max"
                                                ) : (
                                                  <>
                                                    <Plus className="h-3 w-3 mr-1" />
                                                    Add
                                                  </>
                                                )}
                                              </Button>
                                            </div>
                                          </TableCell>
                                        )
                                      })}
                                    </TableRow>
                                  )
                                })}
                              </TableBody>
                            </Table>
                          )
                        })()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
