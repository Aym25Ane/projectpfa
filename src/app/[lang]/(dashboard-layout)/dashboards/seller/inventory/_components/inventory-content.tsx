"use client"

import * as React from "react"
import { useSearchParams, usePathname } from "next/navigation"
import { InventoryFilters } from "./inventory-filters"
import { InventoryGrid } from "./inventory-grid"
import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"
import { getSellerInventoryProducts, getInventoryCategories } from "../_lib/queries"
import { toast } from "@/hooks/use-toast"
import { ensureLocalizedPathname } from "@/lib/i18n"
import type { LocaleType, SellerDashboardDictionary } from "@/types"

interface InventoryContentProps {
  warehouseId: number
  dictionary: SellerDashboardDictionary["inventory"]
  locale: LocaleType
}

export function InventoryContent({ warehouseId, dictionary, locale }: InventoryContentProps) {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const [products, setProducts] = React.useState<any[]>([])
  const [pagination, setPagination] = React.useState<any>({ page: 1, total: 0, totalPages: 1 })
  const [categories, setCategories] = React.useState<any[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isLoadingMore, setIsLoadingMore] = React.useState(false)

  // Extract current filters from search params
  const currentFilters = React.useMemo(() => ({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    stockLevel: searchParams.get('stockLevel') || 'all',
    sort: searchParams.get('sort') || 'name',
    order: searchParams.get('order') || 'asc',
    page: searchParams.get('page') || '1',
    limit: searchParams.get('limit') || '20',
  }), [searchParams])

  // Load categories on mount
  React.useEffect(() => {
    const loadCategories = async () => {
      try {
        const categoriesData = await getInventoryCategories()
        setCategories(categoriesData)
      } catch (error) {
        console.error('Failed to load categories:', error)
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
        console.error('Failed to load products:', error)
        toast({
          title: dictionary.errors.loadProductsFailed.title,
          description: dictionary.errors.loadProductsFailed.description,
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    loadProducts()
  }, [warehouseId, currentFilters, dictionary.errors.loadProductsFailed])

  // Handle stock request
  const handleRequestStock = React.useCallback((productId: number) => {
    const product = products.find(p => p.id === productId)
    if (!product) {
      toast({
        title: dictionary.errors.productNotFound.title,
        description: dictionary.errors.productNotFound.description,
        variant: "destructive",
      })
      return
    }

    // Navigate to create order page with pre-filled data
    const targetPath = ensureLocalizedPathname(`/dashboards/seller/orders/new?productId=${productId}&warehouseId=${warehouseId}`, locale)
    window.location.href = targetPath
  }, [products, warehouseId, locale, dictionary.errors.productNotFound])

  // Handle view details
  const handleViewDetails = React.useCallback((productId: number) => {
    // Navigate to product detail page
    const targetPath = ensureLocalizedPathname(`/dashboards/seller/inventory/${productId}?warehouseId=${warehouseId}`, locale)
    window.location.href = targetPath
  }, [warehouseId, locale])

  // Load more products
  const handleLoadMore = async () => {
    if (isLoadingMore || pagination.page >= pagination.totalPages) return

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
      
      setProducts(prev => [...prev, ...data.products])
      setPagination(data.pagination)
    } catch (error) {
      console.error('Failed to load more products:', error)
      toast({
        title: dictionary.errors.loadProductsFailed.title,
        description: dictionary.errors.loadProductsFailed.description,
        variant: "destructive",
      })
    } finally {
      setIsLoadingMore(false)
    }
  }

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
          onRequestStock={handleRequestStock}
          onViewDetails={handleViewDetails}
          dictionary={dictionary}
          locale={locale}
        />
      )}

      {!isLoading && pagination.page < pagination.totalPages && (
        <div className="flex justify-center pt-4">
          <Button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            variant="outline"
            className="min-w-[120px]"
          >
            {isLoadingMore ? (
              <>
                <DynamicIcon
                  name="Loader"
                  className="mr-2 h-4 w-4 animate-spin"
                />
                {dictionary.loadMore.loading}
              </>
            ) : (
              <>
                <DynamicIcon
                  name="ChevronDown"
                  className="mr-2 h-4 w-4"
                />
                {dictionary.loadMore.loadMore}
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
