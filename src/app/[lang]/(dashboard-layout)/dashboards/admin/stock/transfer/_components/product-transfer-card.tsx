"use client"

import { useState } from "react"
import Image from "next/image"
import { Package2, Plus, ShoppingCart } from "lucide-react"

import type { TransferProduct } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ProductVariantsDialog } from "./product-variants-dialog"
import { useTransferCart } from "./transfer-cart-provider"

interface ProductTransferCardProps {
  product: TransferProduct
}

export function ProductTransferCard({ product }: ProductTransferCardProps) {
  const { addToCart, isInCart } = useTransferCart()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [isLoading, setIsLoading] = useState(false)

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(num)
  }

  const getStockStatusBadge = () => {
    if (product.totalAvailable <= 0) {
      return (
        <Badge variant="destructive" className="text-xs">
          Out of Stock
        </Badge>
      )
    }
    if (product.totalAvailable <= 5) {
      return (
        <Badge
          variant="secondary"
          className="bg-yellow-500 hover:bg-yellow-600 text-white text-xs"
        >
          Low Stock
        </Badge>
      )
    }
    return (
      <Badge className="bg-green-500 hover:bg-green-600 text-xs">
        In Stock
      </Badge>
    )
  }

  const handleQuickAdd = async () => {
    // For products with single variant, add directly
    if (product.variants.length === 1) {
      const variant = product.variants[0]
      const maxQuantity = Math.min(quantity, variant.availableQuantity)

      if (maxQuantity > 0) {
        setIsLoading(true)
        try {
          await addToCart({
            productId: product.id,
            variantAssignmentId: variant.variantAssignmentId,
            productName: product.name,
            productCode: product.code,
            variantName: variant.variantName,
            quantity: maxQuantity,
            availableStock: variant.availableQuantity,
            reservedQuantity: variant.reservedQuantity,
            image: product.image,
            buyPrice: product.buyPrice,
          })
        } finally {
          setIsLoading(false)
        }
      }
    } else {
      // For products with multiple variants, open dialog
      setIsDialogOpen(true)
    }
  }

  // Check if any variants are in cart
  const variantsInCart = product.variants.filter((v) =>
    isInCart(v.variantAssignmentId)
  )
  const hasItemsInCart = variantsInCart.length > 0

  return (
    <>
      <Card className="group hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-start gap-3">
            {/* Product Image */}
            <div className="relative h-16 w-16 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0">
              {product.image ? (
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  className="object-cover"
                  sizes="64px"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Package2 className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
            </div>

            {/* Product Info */}
            <div className="flex-1 space-y-1">
              <CardTitle className="text-sm line-clamp-2">
                {product.name}
              </CardTitle>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{product.code}</span>
                <Badge variant="outline" className="text-xs">
                  {product.categoryName}
                </Badge>
              </div>
              <div className="text-xs text-muted-foreground">
                {formatPrice(product.buyPrice)}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {/* Stock Information */}
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">
                Available Stock
              </div>
              <div className="font-medium">
                {formatNumber(product.totalAvailable)} units
              </div>
            </div>
            {getStockStatusBadge()}
          </div>

          {/* Reserved Stock */}
          {product.totalReserved > 0 && (
            <div className="text-xs text-muted-foreground">
              Reserved: {formatNumber(product.totalReserved)} units
            </div>
          )}

          {/* Variants Information */}
          <div className="text-xs text-muted-foreground">
            {product.variants.length} variant
            {product.variants.length !== 1 ? "s" : ""} available
          </div>

          {/* Cart Status */}
          {hasItemsInCart && (
            <div className="p-2 bg-green-50 border border-green-200 rounded-md">
              <div className="flex items-center gap-1 text-xs text-green-700">
                <ShoppingCart className="w-3 h-3" />
                {variantsInCart.length} variant
                {variantsInCart.length !== 1 ? "s" : ""} in cart
              </div>
            </div>
          )}

          {/* Quick Add Section for Single Variant */}
          {product.variants.length === 1 && product.totalAvailable > 0 && (
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={1}
                max={product.variants[0].availableQuantity}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(1, parseInt(e.target.value) || 1))
                }
                className="w-20 h-8"
              />
              <Button
                size="sm"
                onClick={handleQuickAdd}
                disabled={
                  isLoading || isInCart(product.variants[0].variantAssignmentId)
                }
                className="flex-1 h-8"
              >
                {isLoading ? (
                  "Adding..."
                ) : isInCart(product.variants[0].variantAssignmentId) ? (
                  "In Cart"
                ) : (
                  <>
                    <Plus className="w-3 h-3 mr-1" />
                    Add to Cart
                  </>
                )}
              </Button>
            </div>
          )}

          {/* Multiple Variants Button */}
          {product.variants.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDialogOpen(true)}
              disabled={product.totalAvailable <= 0}
              className="w-full h-8"
            >
              <Package2 className="w-3 h-3 mr-1" />
              Select Variants ({product.variants.length})
            </Button>
          )}

          {/* Out of Stock Message */}
          {product.totalAvailable <= 0 && (
            <div className="text-xs text-red-600 text-center py-2">
              No stock available for transfer
            </div>
          )}
        </CardContent>
      </Card>

      {/* Variants Dialog */}
      <ProductVariantsDialog
        product={product}
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
      />
    </>
  )
}
