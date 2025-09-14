"use client"

import { ProductBrowserFilters } from "./product-browser-filters"
import { ProductBrowserGrid } from "./product-browser-grid"
import { getWarehouseProducts, getCategories } from "../_lib/queries"
import type { ProductSearchParams, POSProduct } from "../types"
import React from "react"

interface ProductBrowserProps {
  searchParams: ProductSearchParams
  onAddToCart: (product: POSProduct, variantAssignmentId: number, quantity: number) => void
}

export function ProductBrowser({ searchParams, onAddToCart }: ProductBrowserProps) {
  const [products, setProducts] = React.useState<POSProduct[]>([])
  const [categories, setCategories] = React.useState<Array<{id: number, name: string, slug: string}>>([])
  const [isProductsLoading, setIsProductsLoading] = React.useState(true)
  const [isCategoriesLoaded, setIsCategoriesLoaded] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Load categories only once on mount (never reload)
  React.useEffect(() => {
    const loadCategories = async () => {
      try {
        const categoriesResult = await getCategories()
        if (categoriesResult.success) {
          setCategories(categoriesResult.data || [])
        }
      } catch (error) {
        console.error("Failed to load categories:", error)
      } finally {
        setIsCategoriesLoaded(true)
      }
    }
    
    if (!isCategoriesLoaded) {
      loadCategories()
    }
  }, [isCategoriesLoaded])

  // Load products when searchParams change
  React.useEffect(() => {
    const loadProducts = async () => {
      setIsProductsLoading(true)
      setError(null)
      
      try {
        const productsResult = await getWarehouseProducts(searchParams)

        if (!productsResult.success) {
          setError(productsResult.error || "Failed to load products")
          return
        }

        setProducts(productsResult.data || [])
      } catch (error) {
        console.error("Failed to load products:", error)
        setError("Failed to load products")
      } finally {
        setIsProductsLoading(false)
      }
    }

    loadProducts()
  }, [searchParams])

  // Show initial skeleton only if categories haven't loaded yet
  if (!isCategoriesLoaded) {
    return <ProductBrowserSkeleton />
  }

  if (error) {
    return (
      <div className="space-y-6">
        {/* Show filters even with error */}
        <ProductBrowserFilters 
          categories={categories}
          searchParams={searchParams}
        />
        
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="mx-auto max-w-md">
            <h3 className="text-lg font-semibold text-red-600">Error Loading Products</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {error}
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Search and Filters - Always visible once categories are loaded */}
      <ProductBrowserFilters 
        categories={categories}
        searchParams={searchParams}
      />

      {/* Products Grid - Show loading state only for this section */}
      {isProductsLoading ? (
        <ProductGridSkeleton />
      ) : (
        <ProductBrowserGrid 
          products={products} 
          onAddToCart={onAddToCart}
        />
      )}
    </div>
  )
}

function ProductBrowserSkeleton() {
  return (
    <div className="space-y-6">
      {/* Filter Controls Skeleton */}
      <div className="flex gap-3">
        <div className="h-12 flex-1 bg-muted animate-pulse rounded-md" />
        <div className="h-12 w-48 bg-muted animate-pulse rounded-md" />
        <div className="h-12 w-12 bg-muted animate-pulse rounded-md" />
      </div>
      
      {/* Results Count Skeleton */}
      <div className="h-6 w-64 bg-muted animate-pulse rounded" />
      
      {/* Grid Skeleton - Compact cards */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="h-48 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>
    </div>
  )
}

function ProductGridSkeleton() {
  return (
    <div className="space-y-6">
      {/* Results Count Skeleton */}
      <div className="h-6 w-64 bg-muted animate-pulse rounded" />
      
      {/* Grid Skeleton - Compact cards */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="h-48 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>
    </div>
  )
}

