"use client"

import * as React from "react"
import { CloudOff } from "lucide-react"

import type { POSPriceMode, POSProduct, ProductSearchParams } from "../types"

import {
  useOfflineCategories,
  useOfflineProducts,
} from "@/hooks/use-offline-products"
import { useOfflineOptional } from "@/contexts/offline-context"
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

export function ProductBrowser({
  searchParams,
  priceMode,
  onAddToCart,
}: ProductBrowserProps) {
  const offlineContext = useOfflineOptional()
  const isOfflineFeatureEnabled = Boolean(offlineContext)
  const isOnline = offlineContext?.isOnline ?? true
  const isDatabaseReady = offlineContext?.isDatabaseReady ?? false

  const [products, setProducts] = React.useState<POSProduct[]>([])
  const [categories, setCategories] = React.useState<
    Array<{ id: number; name: string; slug: string }>
  >([])
  const [isProductsLoading, setIsProductsLoading] = React.useState(true)
  const [isCategoriesLoaded, setIsCategoriesLoaded] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [isUsingOfflineData, setIsUsingOfflineData] = React.useState(false)

  // Offline data hooks
  const { products: offlineProducts, isLoading: offlineProductsLoading } =
    useOfflineProducts({
      categoryId: searchParams.categoryId,
      search: searchParams.search,
      enabled:
        isOfflineFeatureEnabled &&
        isDatabaseReady &&
        offlineContext?.isOnline === false,
    })

  const { categories: offlineCategories, isLoading: offlineCategoriesLoading } =
    useOfflineCategories()

  // Load categories - prefer server, fallback to offline
  React.useEffect(() => {
    const loadCategories = async () => {
      if (isOnline) {
        try {
          const categoriesResult = await getCategories()
          if (categoriesResult.success) {
            setCategories(categoriesResult.data || [])
            setIsCategoriesLoaded(true)
            return
          }
        } catch (error) {
          console.error("Failed to load categories from server:", error)
        }
      }

      // Fallback to offline categories
      if (isDatabaseReady && offlineCategories.length > 0) {
        setCategories(offlineCategories)
        setIsCategoriesLoaded(true)
      }
    }

    if (!isCategoriesLoaded) {
      loadCategories()
    }
  }, [isOnline, isDatabaseReady, offlineCategories, isCategoriesLoaded])

  // Load products - prefer server when online, use offline when not
  React.useEffect(() => {
    const loadProducts = async () => {
      setIsProductsLoading(true)
      setError(null)
      setIsUsingOfflineData(false)

      if (isOnline) {
        try {
          const productsResult = await getWarehouseProducts(searchParams)

          if (productsResult.success) {
            setProducts(productsResult.data || [])
            setIsProductsLoading(false)
            return
          }

          // Server call failed, try offline fallback
          console.warn("Server products fetch failed:", productsResult.error)
        } catch (error) {
          console.error("Failed to load products from server:", error)
        }
      }

      // Use offline data (either because offline or server failed)
      if (
        isOfflineFeatureEnabled &&
        isDatabaseReady &&
        !offlineProductsLoading
      ) {
        // Convert offline products to POSProduct format (simplified)
        const convertedProducts = offlineProducts.map((op) =>
          convertOfflineProduct(op)
        )
        setProducts(convertedProducts)
        setIsUsingOfflineData(true)

        if (offlineProducts.length === 0 && !isOnline) {
          setError("No cached products available. Connect to sync data.")
        }
      }

      setIsProductsLoading(false)
    }

    loadProducts()
  }, [
    searchParams,
    isOnline,
    isDatabaseReady,
    isOfflineFeatureEnabled,
    offlineProducts,
    offlineProductsLoading,
  ])

  // Show initial skeleton only if categories haven't loaded yet
  if (!isCategoriesLoaded && !offlineCategoriesLoading) {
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
      {/* Offline Data Indicator */}
      {isUsingOfflineData && (
        <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-sm">
          <CloudOff className="h-4 w-4 text-amber-600" />
          <span className="text-amber-700 dark:text-amber-400">
            Showing cached products. Some data may be outdated.
          </span>
        </div>
      )}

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

/**
 * Convert offline product to POSProduct format
 * Note: This is a simplified conversion - offline mode shows basic product info
 * without full variant details (user needs to be online to get complete variant data)
 */
function convertOfflineProduct(offlineProduct: {
  id: number
  name: string
  code: string
  categoryId: number
  categoryName: string
  sellingPrice: number
  posPrice: number
  wareHousePrice: number
  images: string[]
  description: string | null
  variantType: "COLOR_SIZE" | "CUSTOM" | "NONE"
  status: "DRAFT" | "AVAILABLE" | "SOLD_OUT"
  lastSynced: number
}): POSProduct {
  const now = new Date()
  const syncDate = new Date(offlineProduct.lastSynced)

  return {
    // Core identifiers
    id: offlineProduct.id,
    name: offlineProduct.name,
    code: offlineProduct.code,
    categoryId: offlineProduct.categoryId,

    // Pricing
    buyPrice: 0, // Not available offline
    sellingPrice: offlineProduct.sellingPrice,
    oldPrice: null,
    posPrice: offlineProduct.posPrice,
    wareHousePrice: offlineProduct.wareHousePrice,

    // Product details
    providerId: "", // Not available offline
    images: offlineProduct.images,
    video: null,
    description: offlineProduct.description,
    ratingStars: 0,
    variantType: offlineProduct.variantType,
    status: offlineProduct.status,
    minimumSellerType: "NORMAL",

    // Visibility
    isPublic: true,
    allowedSellerIds: [],

    // Timestamps
    createdAt: syncDate,
    updatedAt: syncDate,

    // Relations
    category: {
      id: offlineProduct.categoryId,
      name: offlineProduct.categoryName,
      slug: offlineProduct.categoryName.toLowerCase().replace(/\s+/g, "-"),
      description: null,
      createdAt: now,
    },

    // Empty variant assignments - will be populated when online
    // For offline, users need to scan barcodes or we'll load variants separately
    productVariantAssignments: [],
  }
}
