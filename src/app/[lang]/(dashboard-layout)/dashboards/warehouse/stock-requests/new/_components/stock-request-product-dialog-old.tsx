"use client"

import * as React from "react"
import Image from "next/image"
import { Minus, Package, Plus } from "lucide-react"

import type { StockRequestCartItem } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getProductVariantsForStockRequest } from "../_lib/queries"

interface StockRequestProductDialogProps {
  productId: number | null
  sourceType: "MAIN_STOCK" | "WAREHOUSE"
  sourceWarehouseId?: number
  isOpen: boolean
  onClose: () => void
  cartItems: StockRequestCartItem[]
  onAddToCart: (item: StockRequestCartItem) => void
}

interface ProductVariant {
  variantAssignmentId: number
  stockId: number
  variantName: string
  sku: string
  quantity: number
  reservedQuantity: number
  availableQuantity: number
  isRequestable: boolean
  color?: { name: string; hexCode?: string }
  size?: { name: string }
}

interface ProductDetails {
  product: {
    id: number
    name: string
    code: string
    categoryName: string
    buyPrice: number
    image?: string
  }
  variants: ProductVariant[]
}

export function StockRequestProductDialog({
  productId,
  sourceType,
  sourceWarehouseId,
  isOpen,
  onClose,
  cartItems,
  onAddToCart,
}: StockRequestProductDialogProps) {
  const [productDetails, setProductDetails] =
    React.useState<ProductDetails | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [selectedVariants, setSelectedVariants] = React.useState<
    Record<number, number>
  >({})

  // Load product details when dialog opens
  React.useEffect(() => {
    if (!isOpen || !productId) {
      setProductDetails(null)
      setSelectedVariants({})
      return
    }

    async function loadProductDetails() {
      setLoading(true)
      try {
        const details = await getProductVariantsForStockRequest({
          productId: productId!,
          sourceType,
          sourceWarehouseId,
        })
        setProductDetails(details)
      } catch (error) {
        console.error("Failed to load product details:", error)
        setProductDetails(null)
      } finally {
        setLoading(false)
      }
    }

    loadProductDetails()
  }, [isOpen, productId, sourceType, sourceWarehouseId])

  // Check if variant is already in cart
  const isVariantInCart = (variantAssignmentId: number) => {
    return cartItems.some(
      (item) => item.variantAssignmentId === variantAssignmentId
    )
  }

  // Get cart item for variant
  const getCartItemForVariant = (variantAssignmentId: number) => {
    return cartItems.find(
      (item) => item.variantAssignmentId === variantAssignmentId
    )
  }

  // Handle quantity change
  const handleQuantityChange = (
    variantAssignmentId: number,
    quantity: number
  ) => {
    setSelectedVariants((prev) => ({
      ...prev,
      [variantAssignmentId]: Math.max(1, quantity),
    }))
  }

  // Handle add to cart
  const handleAddToCart = (variant: ProductVariant) => {
    if (!productDetails) return

    const quantity = selectedVariants[variant.variantAssignmentId] || 1
    const requestedQuantity = Math.min(quantity, variant.availableQuantity)

    const cartItem: StockRequestCartItem = {
      id: `${variant.variantAssignmentId}-${Date.now()}`,
      productId: productDetails.product.id,
      variantAssignmentId: variant.variantAssignmentId,
      stockId: variant.stockId,
      productName: productDetails.product.name,
      variantDetails: variant.variantName,
      productCode: productDetails.product.code,
      buyPrice: productDetails.product.buyPrice,
      requestedQuantity,
      availableQuantity: variant.availableQuantity,
      imageUrl: productDetails.product.image,
      addedAt: new Date(),
      addMethod: "MANUAL",
    }

    onAddToCart(cartItem)

    // Reset selected quantity for this variant
    setSelectedVariants((prev) => ({
      ...prev,
      [variant.variantAssignmentId]: 1,
    }))
  }

  if (!isOpen) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Product to Request</DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-4">
            <div className="h-6 bg-muted animate-pulse rounded" />
            <div className="h-32 bg-muted animate-pulse rounded" />
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded" />
              ))}
            </div>
          </div>
        ) : productDetails ? (
          <div className="space-y-6">
            {/* Product Header */}
            <div className="flex gap-4">
              <div className="flex-shrink-0 relative w-20 h-20">
                {productDetails.product.image ? (
                  <Image
                    src={productDetails.product.image}
                    alt={productDetails.product.name}
                    fill
                    className="object-cover rounded-lg"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <div className="w-20 h-20 bg-muted rounded-lg flex items-center justify-center">
                    <Package className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">
                  {productDetails.product.name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {productDetails.product.code} •{" "}
                  {productDetails.product.categoryName}
                </p>
                <p className="text-sm">
                  Buy Price:{" "}
                  <span className="font-medium">
                    {productDetails.product.buyPrice.toFixed(2)} DH
                  </span>
                </p>
              </div>
            </div>

            {/* Variants */}
            <div className="space-y-4">
              <h4 className="font-medium">Available Variants</h4>

              {productDetails.variants.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  No variants available for request
                </p>
              ) : (
                <div className="space-y-3">
                  {productDetails.variants.map((variant) => {
                    const inCart = isVariantInCart(variant.variantAssignmentId)
                    const cartItem = getCartItemForVariant(
                      variant.variantAssignmentId
                    )
                    const selectedQty =
                      selectedVariants[variant.variantAssignmentId] || 1

                    return (
                      <Card key={variant.variantAssignmentId}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h5 className="font-medium">
                                  {variant.variantName}
                                </h5>
                                {variant.color && (
                                  <div
                                    className="w-4 h-4 rounded-full border"
                                    style={{
                                      backgroundColor:
                                        variant.color.hexCode || "#ccc",
                                    }}
                                  />
                                )}
                                {inCart && (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs"
                                  >
                                    In Cart ({cartItem?.requestedQuantity})
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span>SKU: {variant.sku}</span>
                                <span>
                                  Available: {variant.availableQuantity}
                                </span>
                                <span
                                  className={cn(
                                    variant.isRequestable
                                      ? "text-green-600"
                                      : "text-red-600"
                                  )}
                                >
                                  {variant.isRequestable
                                    ? "Requestable"
                                    : "Not Available"}
                                </span>
                              </div>
                            </div>

                            {variant.isRequestable && (
                              <div className="flex items-center gap-3">
                                {!inCart ? (
                                  <>
                                    {/* Quantity Selector */}
                                    <div className="flex items-center gap-2">
                                      <Label
                                        htmlFor={`qty-${variant.variantAssignmentId}`}
                                        className="text-sm"
                                      >
                                        Qty:
                                      </Label>
                                      <div className="flex items-center gap-1">
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() =>
                                            handleQuantityChange(
                                              variant.variantAssignmentId,
                                              selectedQty - 1
                                            )
                                          }
                                          disabled={selectedQty <= 1}
                                        >
                                          <Minus className="h-3 w-3" />
                                        </Button>

                                        <Input
                                          id={`qty-${variant.variantAssignmentId}`}
                                          type="number"
                                          value={selectedQty}
                                          onChange={(e) =>
                                            handleQuantityChange(
                                              variant.variantAssignmentId,
                                              parseInt(e.target.value) || 1
                                            )
                                          }
                                          min={1}
                                          max={variant.availableQuantity}
                                          className="w-16 text-center h-8"
                                        />

                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() =>
                                            handleQuantityChange(
                                              variant.variantAssignmentId,
                                              selectedQty + 1
                                            )
                                          }
                                          disabled={
                                            selectedQty >=
                                            variant.availableQuantity
                                          }
                                        >
                                          <Plus className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Add Button */}
                                    <Button
                                      size="sm"
                                      onClick={() => handleAddToCart(variant)}
                                    >
                                      <Plus className="h-3 w-3 mr-1" />
                                      Add
                                    </Button>
                                  </>
                                ) : (
                                  <Badge
                                    variant="outline"
                                    className="text-green-600"
                                  >
                                    Added to Cart
                                  </Badge>
                                )}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">
              Failed to load product details
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
