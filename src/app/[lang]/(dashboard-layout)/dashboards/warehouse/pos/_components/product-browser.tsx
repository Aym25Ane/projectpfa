"use client"

import * as React from "react"
import { CloudOff } from "lucide-react"

import type { POSPriceMode, POSProduct, ProductSearchParams } from "../types"

import { getCategories, getWarehouseProducts } from "../_lib/queries"
import { ProductBrowserFilters } from "./product-browser-filters"
import { ProductBrowserGrid } from "./product-browser-grid"

interface ProductBrowserProps {
  searchParams: ProductSearchParams
  priceMode: POSPriceMode
  onAddToCart: (
    product: POSProduct,
    variantAssignmentId: number,
    quantity: number
  ) => void
}

const PRODUCT_REFRESH_INTERVAL_MS = 20_000

export function ProductBrowser({
  searchParams,
  priceMode,
  onAddToCart,
}: ProductBrowserProps) {
  const [products, setProducts] = React.useState<POSProduct[]>([])
  const [categories, setCategories] = React.useState<
    Array<{ id: number; name: string; slug: string }>
  >([])
  const [isProductsLoading, setIsProductsLoading] = React.useState(true)
  const [isCategoriesLoaded, setIsCategoriesLoaded] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Load categories
  React.useEffect(() => {
    const loadCategories = async () => {
      try {
        const categoriesResult = await getCategories()
        if (categoriesResult.success) {
          setCategories(categoriesResult.data || [])
        } else {
          setError(categoriesResult.error || "Failed to load categories")
        }
        setIsCategoriesLoaded(true)
      } catch (error) {
        console.error("Failed to load categories from server:", error)
        setError("Failed to load categories")
        setIsCategoriesLoaded(true)
      }
    }

    if (!isCategoriesLoaded) {
      void loadCategories()
    }
  }, [isCategoriesLoaded])

  const loadProducts = React.useCallback(
    async (options?: { background?: boolean }) => {
      const isBackgroundRefresh = options?.background ?? false

      if (!isBackgroundRefresh) {
        setIsProductsLoading(true)
      }

      setError(null)

      try {
        const productsResult = await getWarehouseProducts(searchParams)

        if (productsResult.success) {
          setProducts(productsResult.data || [])
        } else {
          console.warn("Server products fetch failed:", productsResult.error)
          setError(productsResult.error || "Failed to load products")
        }
      } catch (error) {
        console.error("Failed to load products from server:", error)
        setError("Failed to load products")
      }

      if (!isBackgroundRefresh) {
        setIsProductsLoading(false)
      }
    },
    [searchParams]
  )

  // Load products - prefer server when online, use offline when not
  React.useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  // Keep Browse tab fresh after stock transfers and when tab regains focus
  React.useEffect(() => {
    const refreshInBackground = () => {
      if (document.visibilityState === "visible") {
        void loadProducts({ background: true })
      }
    }

    const interval = window.setInterval(
      refreshInBackground,
      PRODUCT_REFRESH_INTERVAL_MS
    )

    window.addEventListener("focus", refreshInBackground)
    document.addEventListener("visibilitychange", refreshInBackground)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", refreshInBackground)
      document.removeEventListener("visibilitychange", refreshInBackground)
    }
  }, [loadProducts])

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
            <CloudOff className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold text-red-600">
              Error Loading Products
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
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
          priceMode={priceMode}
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
