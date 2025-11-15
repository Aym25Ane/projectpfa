"use client"

import * as React from "react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { SellerInventoryProduct } from "../types"

import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"
import { InventoryProductCard } from "./inventory-product-card"

interface InventoryGridProps {
  products: SellerInventoryProduct[]
  isLoading?: boolean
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
        <DynamicIcon
          name="Package"
          className="h-16 w-16 text-muted-foreground mx-auto mb-6"
        />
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

  const scrollHint = dictionary.loadMore.scrollHint

  const renderFooterSummary = () => {
    if (!hasMore && !isLoadingMore && !scrollHint) {
      return null
    }

    return (
      <div className="mx-auto flex w-full max-w-xl items-center justify-center gap-2 rounded-xl border border-border/60 bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur-sm sm:text-sm">
        {isLoadingMore ? (
          <span className="flex items-center gap-1 text-muted-foreground/80">
            <DynamicIcon name="Loader" className="h-3.5 w-3.5 animate-spin" />
            {dictionary.loadMore.loading}
          </span>
        ) : hasMore && !onLoadMore && scrollHint ? (
          <span className="flex items-center gap-2 text-muted-foreground/80">
            <DynamicIcon name="ArrowDown" className="h-4 w-4" />
            {scrollHint}
          </span>
        ) : null}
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
                <DynamicIcon
                  name="RotateCcw"
                  className="mr-2 h-4 w-4 animate-spin"
                />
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

      {renderFooterSummary()}
    </div>
  )
}
