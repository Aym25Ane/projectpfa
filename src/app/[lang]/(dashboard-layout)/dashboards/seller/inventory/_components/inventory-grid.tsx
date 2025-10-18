"use client"

import * as React from "react"
import { InventoryProductCard } from "./inventory-product-card"
import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"
import type { SellerInventoryProduct } from "../types"
import type { LocaleType, SellerDashboardDictionary } from "@/types"

interface InventoryGridProps {
  products: SellerInventoryProduct[]
  isLoading?: boolean
  onRequestStock: (productId: number) => void
  onViewDetails?: (productId: number) => void
  onLoadMore?: () => void
  hasMore?: boolean
  isLoadingMore?: boolean
  dictionary: SellerDashboardDictionary["inventory"]
  locale: LocaleType
}

export function InventoryGrid({
  products,
  isLoading = false,
  onRequestStock,
  onViewDetails,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
  dictionary,
  locale,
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
          {dictionary.emptyStates.noProducts.title}
        </h3>
        <p className="text-muted-foreground mb-6 max-w-md mx-auto">
          {dictionary.emptyStates.noProducts.description}
        </p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          <DynamicIcon name="RefreshCw" className="mr-2 h-4 w-4" />
          {dictionary.emptyStates.noProducts.cta}
        </Button>
      </div>
    )
  }

  const showingText = products.length === 1
    ? dictionary.loadMore.showingCount.singular.replace("{count}", products.length.toString())
    : dictionary.loadMore.showingCount.plural.replace("{count}", products.length.toString())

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
            dictionary={dictionary.productCard}
            locale={locale}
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
                {dictionary.loadMore.loading}
              </>
            ) : (
              <>
                <DynamicIcon name="Plus" className="mr-2 h-4 w-4" />
                {dictionary.loadMore.loadMore}
              </>
            )}
          </Button>
        </div>
      )}

      {/* Mobile-optimized results summary */}
      <div className="text-center text-sm text-muted-foreground py-4 border-t">
        {showingText}
        {hasMore && ` • ${dictionary.loadMore.scrollHint}`}
      </div>
    </div>
  )
}
