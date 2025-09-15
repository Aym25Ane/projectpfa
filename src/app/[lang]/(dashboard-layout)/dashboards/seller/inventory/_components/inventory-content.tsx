"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { InventoryFilters } from "./inventory-filters"
import { InventoryGrid } from "./inventory-grid"
import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"
import { getSellerInventoryProducts, getInventoryCategories } from "../_lib/queries"
import { toast } from "@/hooks/use-toast"
import type { SellerInventorySearchParams } from "../types"

interface InventoryContentProps {
  warehouseId: number
}

export function InventoryContent({ warehouseId }: InventoryContentProps) {
  const searchParams = useSearchParams()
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
          title: "Error",
          description: "Failed to load products. Please try again.",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    loadProducts()
  }, [warehouseId, currentFilters])

  // Handle stock request
  const handleRequestStock = React.useCallback((productId: number) => {
    const product = products.find(p => p.id === productId)
    if (!product) {
      toast({
        title: "Error",
        description: "Product not found.",
        variant: "destructive",
      })
      return
    }

    // Navigate to create order page with pre-filled data
    window.location.href = `/dashboards/seller/orders/new?productId=${productId}&warehouseId=${warehouseId}`
  }, [products, warehouseId])

  // Handle view details
  const handleViewDetails = React.useCallback((productId: number) => {
    // Navigate to product detail page
    window.location.href = `/dashboards/seller/inventory/${productId}?warehouseId=${warehouseId}`
  }, [warehouseId])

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
        title: "Error",
        description: "Failed to load more products. Please try again.",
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
                Loading...
              </>
            ) : (
              <>
                <DynamicIcon
                  name="ChevronDown"
                  className="mr-2 h-4 w-4"
                />
                Load More
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}
