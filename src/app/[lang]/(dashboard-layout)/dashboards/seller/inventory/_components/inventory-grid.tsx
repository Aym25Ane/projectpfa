"use client"

import * as React from "react"
import { InventoryProductCard } from "./inventory-product-card"
import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"
import type { SellerInventoryProduct } from "../types"

interface InventoryGridProps {
  products: SellerInventoryProduct[]
  isLoading?: boolean
  onRequestStock: (productId: number) => void
  onViewDetails?: (productId: number) => void
  onLoadMore?: () => void
  hasMore?: boolean
  isLoadingMore?: boolean
}

export function InventoryGrid({
  products,
  isLoading = false,
  onRequestStock,
  onViewDetails,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
}: InventoryGridProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="border-2 border-muted rounded-lg p-4 space-y-4">
                {/* Image skeleton */}
                <div className="aspect-square w-full bg-muted rounded-lg"></div>
                
                {/* Content skeleton */}
                <div className="space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </div>
                
                {/* Stats skeleton */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-12 bg-muted rounded"></div>
                  <div className="h-12 bg-muted rounded"></div>
                </div>
                
                {/* Button skeleton */}
                <div className="h-10 bg-muted rounded"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-16">
        <DynamicIcon name="Package" className="h-16 w-16 text-muted-foreground mx-auto mb-6" />
        <h3 className="text-lg font-semibold text-foreground mb-2">
          No Products Found
        </h3>
        <p className="text-muted-foreground mb-6 max-w-md mx-auto">
          No products match your current filters. Try adjusting your search criteria or selecting a different warehouse.
        </p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          <DynamicIcon name="RefreshCw" className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
        {products.map((product) => (
          <InventoryProductCard
            key={product.id}
            product={product}
            onRequestStock={onRequestStock}
            onViewDetails={onViewDetails}
          />
        ))}
      </div>

      {/* Load More Button */}
      {hasMore && onLoadMore && (
        <div className="flex justify-center pt-8">
          <Button
            onClick={onLoadMore}
            disabled={isLoadingMore}
            variant="outline"
            size="lg"
            className="min-w-40"
          >
            {isLoadingMore ? (
              <>
                <DynamicIcon name="RotateCcw" className="mr-2 h-4 w-4 animate-spin" />
                Loading...
              </>
            ) : (
              <>
                <DynamicIcon name="Plus" className="mr-2 h-4 w-4" />
                Load More Products
              </>
            )}
          </Button>
        </div>
      )}

      {/* Mobile-optimized results summary */}
      <div className="text-center text-sm text-muted-foreground py-4 border-t">
        Showing {products.length} product{products.length !== 1 ? 's' : ''}
        {hasMore && ' • Scroll down or tap "Load More" to see additional items'}
      </div>
    </div>
  )
}
