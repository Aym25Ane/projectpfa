"use client"

import * as React from "react"
import Image from "next/image"
import { Eye, Package, Plus, Search } from "lucide-react"

import type { ProductStockForRequest, StockRequestCartItem } from "../types"

import { cn } from "@/lib/utils"

import { useDebounce } from "@/hooks/use-debounce"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { getProductsForStockRequest } from "../_lib/queries"

interface StockRequestProductGridProps {
  sourceType: "MAIN_STOCK" | "WAREHOUSE"
  sourceWarehouseId?: number
  cartItems: StockRequestCartItem[]
  onViewProductDetails: (productId: number) => void
}

export function StockRequestProductGrid({
  sourceType,
  sourceWarehouseId,
  cartItems,
  onViewProductDetails,
}: StockRequestProductGridProps) {
  const [products, setProducts] = React.useState<ProductStockForRequest[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [hasMore, setHasMore] = React.useState(true)

  // Debounce search to prevent excessive API calls
  const debouncedSearch = useDebounce(search, 300)

  // Load products when source or search changes
  React.useEffect(() => {
    async function loadProducts() {
      if (!sourceType) return

      setLoading(true)
      try {
        const result = await getProductsForStockRequest({
          sourceType,
          sourceWarehouseId,
          search: debouncedSearch,
          page,
          limit: 20,
          sort: "name",
          order: "asc",
        })

        if (page === 1) {
          setProducts(result.products)
        } else {
          setProducts((prev) => [...prev, ...result.products])
        }

        setHasMore(page < result.pagination.totalPages)
      } catch (error) {
        console.error("Failed to load products:", error)
        if (page === 1) {
          setProducts([])
        }
      } finally {
        setLoading(false)
      }
    }

    loadProducts()
  }, [sourceType, sourceWarehouseId, debouncedSearch, page])

  // Reset page when search changes
  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  // Check if product is already in cart
  const isInCart = (productId: number) => {
    return cartItems.some((item) => item.productId === productId)
  }

  const loadMore = () => {
    if (!loading && hasMore) {
      setPage((prev) => prev + 1)
    }
  }

  if (loading && page === 1) {
    return (
      <div className="space-y-4">
        {/* Search skeleton */}
        <div className="flex gap-4">
          <div className="h-10 w-full max-w-md bg-muted animate-pulse rounded" />
        </div>

        {/* Grid skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="h-32 bg-muted animate-pulse rounded" />
                  <div className="h-4 bg-muted animate-pulse rounded" />
                  <div className="h-3 bg-muted animate-pulse rounded w-2/3" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-12">
        <Package className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
        <h3 className="text-lg font-medium mb-2">No Products Found</h3>
        <p className="text-muted-foreground">
          {search
            ? "Try adjusting your search terms"
            : "No products available in this source"}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Search and Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search products by name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Results Info */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {products.length === 0
            ? "No products found"
            : `Showing ${products.length} products`}
        </p>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((product) => (
          <Card
            key={product.id}
            className={cn(
              "transition-colors hover:border-primary/50",
              isInCart(product.id) && "ring-2 ring-primary/20"
            )}
          >
            <CardContent className="p-4">
              <div className="space-y-3">
                {/* Product Image */}
                <div className="aspect-square bg-muted rounded-lg overflow-hidden relative">
                  {product.image ? (
                    <Image
                      src={product.image}
                      alt={product.name}
                      fill
                      className="object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}
                </div>

                {/* Product Info */}
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-sm line-clamp-2">
                      {product.name}
                    </h3>
                    {isInCart(product.id) && (
                      <Badge variant="secondary" className="text-xs">
                        In Cart
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {product.code} • {product.categoryName}
                  </p>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {product.variantCount} variant
                      {product.variantCount !== 1 ? "s" : ""}
                    </span>
                    <span
                      className={cn(
                        "font-medium",
                        product.availableQuantity > 0
                          ? "text-green-600"
                          : "text-red-600"
                      )}
                    >
                      {product.availableQuantity} available
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onViewProductDetails(product.id)}
                    className="flex-1"
                  >
                    <Eye className="h-3 w-3 mr-1" />
                    View Details
                  </Button>

                  {product.availableQuantity > 0 && (
                    <Button
                      size="sm"
                      onClick={() => onViewProductDetails(product.id)}
                      disabled={isInCart(product.id)}
                      className="flex-1"
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      {isInCart(product.id) ? "Added" : "Add"}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Load More */}
      {hasMore && (
        <div className="flex justify-center">
          <Button
            onClick={loadMore}
            variant="outline"
            disabled={loading}
            className="min-w-32"
          >
            {loading ? "Loading..." : "Load More"}
          </Button>
        </div>
      )}
    </div>
  )
}
