"use client"

import * as React from "react"

import type { POSPriceMode, POSProduct } from "../types"

import { ProductBrowserCard } from "./product-browser-card"
import { ProductVariantDialog } from "./product-variant-dialog"

interface ProductBrowserGridProps {
  products: POSProduct[]
  priceMode: POSPriceMode
  onAddToCart: (
    product: POSProduct,
    variantAssignmentId: number,
    quantity: number
  ) => void
}

export function ProductBrowserGrid({
  products,
  onAddToCart,
  priceMode,
}: ProductBrowserGridProps) {
  const [selectedProduct, setSelectedProduct] =
    React.useState<POSProduct | null>(null)
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)

  const handleProductSelect = (product: POSProduct) => {
    // Check if product has multiple variants
    const availableVariants = product.productVariantAssignments.filter(
      (assignment) =>
        assignment.isActive &&
        assignment.warehouseStocks.some(
          (stock) => stock.quantity - stock.reservedQuantity > 0
        )
    )

    if (availableVariants.length === 1) {
      // Single variant - add directly to cart
      const variant = availableVariants[0]
      onAddToCart(product, variant.id, 1)
    } else if (availableVariants.length > 1) {
      // Multiple variants - show selection dialog
      setSelectedProduct(product)
      setIsDialogOpen(true)
    }
  }

  const handleVariantSelect = (
    variantAssignmentId: number,
    quantity: number
  ) => {
    if (selectedProduct) {
      onAddToCart(selectedProduct, variantAssignmentId, quantity)
      setIsDialogOpen(false)
      setSelectedProduct(null)
    }
  }

  const handleCloseDialog = () => {
    setIsDialogOpen(false)
    setSelectedProduct(null)
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="mx-auto max-w-md">
          <h3 className="text-xl font-semibold">No products found</h3>
          <p className="mt-3 text-muted-foreground">
            Try adjusting your search criteria or check back later.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        {/* Results Count - Touch friendly */}
        <div className="flex items-center justify-between">
          <p className="text-lg font-medium text-muted-foreground">
            {products.length} {products.length === 1 ? "product" : "products"}{" "}
            available
          </p>
        </div>

        {/* Products Grid - Smaller cards, more columns */}
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {products.map((product) => (
            <ProductBrowserCard
              key={product.id}
              product={product}
              priceMode={priceMode}
              onSelect={handleProductSelect}
            />
          ))}
        </div>
      </div>

      {/* Product Variant Selection Dialog */}
      {selectedProduct && (
        <ProductVariantDialog
          product={selectedProduct}
          isOpen={isDialogOpen}
          onClose={handleCloseDialog}
          onVariantSelect={handleVariantSelect}
          priceMode={priceMode}
        />
      )}
    </>
  )
}
