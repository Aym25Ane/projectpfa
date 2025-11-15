"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"

import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { toast } from "@/hooks/use-toast"
import { DynamicIcon } from "@/components/dynamic-icon"
import {
  getInventoryCategories,
  getSellerInventoryProducts,
} from "../_lib/queries"
import { InventoryFilters } from "./inventory-filters"
import { InventoryGrid } from "./inventory-grid"

interface InventoryContentProps {
  warehouseId: number
  dictionary: SellerDashboardDictionary["inventory"]
  locale: LocaleType
}

export function InventoryContent({
  warehouseId,
  dictionary,
  locale,
}: InventoryContentProps) {
  const searchParams = useSearchParams()
  const [products, setProducts] = React.useState<any[]>([])
  const [pagination, setPagination] = React.useState<any>({
    page: 1,
    total: 0,
    totalPages: 1,
  })
  const [categories, setCategories] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isLoadingMore, setIsLoadingMore] = React.useState(false)
  const loadMoreRef = React.useRef<HTMLDivElement | null>(null)
  const observerRef = React.useRef<IntersectionObserver | null>(null)

  const loadProductsError = dictionary.errors.loadProductsFailed
  const loadMoreLabels = dictionary.loadMore
  const loadProductsErrorTitle = loadProductsError.title
  const loadProductsErrorDescription = loadProductsError.description

  // Extract current filters from search params
  const currentFilters = React.useMemo(
    () => ({
      search: searchParams.get("search") || "",
      category: searchParams.get("category") || "",
      stockLevel: searchParams.get("stockLevel") || "all",
      sort: searchParams.get("sort") || "name",
      order: searchParams.get("order") || "asc",
      page: searchParams.get("page") || "1",
      limit: searchParams.get("limit") || "10",
    }),
    [searchParams]
  )

  const hasMorePages = pagination.page < pagination.totalPages

  // Load categories on mount
  React.useEffect(() => {
    const loadCategories = async () => {
      try {
        const categoriesData = await getInventoryCategories()
        setCategories(categoriesData)
      } catch (error) {
        console.error("Failed to load categories:", error)
      }
    }
    loadCategories()
  }, [])

  // Load products when warehouse or filters change
  React.useEffect(() => {
    const loadProducts = async () => {
      if (!warehouseId) return

      setIsLoading(true)
      try {
        const data = await getSellerInventoryProducts({
          warehouseId,
          search: currentFilters.search,
          category: currentFilters.category,
          stockLevel: currentFilters.stockLevel as any,
          page: currentFilters.page,
          limit: currentFilters.limit,
          sort: currentFilters.sort,
          order: currentFilters.order as any,
        })

        setProducts(data.products)
        setPagination(data.pagination)
      } catch (error) {
        console.error("Failed to load products:", error)
        toast({
          title: loadProductsErrorTitle,
          description: loadProductsErrorDescription,
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    loadProducts()
  }, [
    warehouseId,
    currentFilters,
    loadProductsErrorDescription,
    loadProductsErrorTitle,
  ])

  // Handle view details
  const handleViewDetails = React.useCallback(
    (productId: number) => {
      // Navigate to product detail page
      const targetPath = ensureLocalizedPathname(
        `/dashboards/seller/inventory/${productId}?warehouseId=${warehouseId}`,
        locale
      )
      window.location.href = targetPath
    },
    [warehouseId, locale]
  )

  const loadMore = React.useCallback(async () => {
    if (isLoadingMore || isLoading || !hasMorePages) {
      return
    }

    setIsLoadingMore(true)
    try {
      const data = await getSellerInventoryProducts({
        warehouseId,
        search: currentFilters.search,
        category: currentFilters.category,
        stockLevel: currentFilters.stockLevel as any,
        page: (pagination.page + 1).toString(),
        limit: currentFilters.limit,
        sort: currentFilters.sort,
        order: currentFilters.order as any,
      })

      setProducts((prev) => [...prev, ...data.products])
      setPagination(data.pagination)
    } catch (error) {
      console.error("Failed to load more products:", error)
      toast({
        title: loadProductsErrorTitle,
        description: loadProductsErrorDescription,
        variant: "destructive",
      })
    } finally {
      setIsLoadingMore(false)
    }
  }, [
    currentFilters,
    hasMorePages,
    isLoading,
    isLoadingMore,
    loadProductsErrorDescription,
    loadProductsErrorTitle,
    pagination.page,
    warehouseId,
  ])

  React.useEffect(() => {
    const sentinel = loadMoreRef.current

    if (observerRef.current) {
      observerRef.current.disconnect()
      observerRef.current = null
    }

    if (!sentinel || !hasMorePages || isLoading) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries
        if (entry?.isIntersecting) {
          void loadMore()
        }
      },
      {
        rootMargin: "200px",
      }
    )

    observer.observe(sentinel)
    observerRef.current = observer

    return () => {
      observer.disconnect()
    }
  }, [hasMorePages, isLoading, loadMore])

  return (
    <div className="space-y-4">
      <InventoryFilters
        categories={categories}
        currentFilters={currentFilters}
        totalCount={pagination.total}
        dictionary={dictionary.filters}
        locale={locale}
      />

      {isLoading ? (
        <div className="grid gap-4 sm:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      ) : (
        <InventoryGrid
          products={products}
          onViewDetails={handleViewDetails}
          dictionary={dictionary}
          locale={locale}
        />
      )}

      {!isLoading && (hasMorePages || isLoadingMore) && (
        <div
          ref={loadMoreRef}
          className="flex justify-center py-4 text-sm text-muted-foreground"
        >
          {isLoadingMore ? (
            <span className="flex items-center gap-2">
              <DynamicIcon name="Loader" className="h-4 w-4 animate-spin" />
              {loadMoreLabels.loading}
            </span>
          ) : (
            <span className="flex items-center gap-2 text-muted-foreground/70">
              <DynamicIcon name="ChevronDown" className="h-4 w-4" />
              {loadMoreLabels.scrollHint ?? loadMoreLabels.loadMore}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
