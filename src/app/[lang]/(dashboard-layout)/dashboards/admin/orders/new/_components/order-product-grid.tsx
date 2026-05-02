"use client"

import * as React from "react"
import Image from "next/image"
import { toast } from "sonner"
import {
  AlertTriangle,
  Eye,
  Filter,
  Package,
  Search,
  XCircle,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { OrderCartItem, ProductStockForOrder } from "../types"

import { formatCurrency } from "@/lib/utils"
import { useDebounce } from "@/hooks/use-debounce"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getCategoriesForOrder,
  getWarehouseProductsForOrder,
} from "../_lib/queries"

// Simple blur placeholder for loading state
const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

interface OrderProductGridProps {
  warehouseId: number
  cartItems: OrderCartItem[]
  onViewProductDetails: (productId: number) => void
  hideTotalValue?: boolean // Hide total value for sellers
  dictionary?: SellerDashboardDictionary["orders"]["create"]["productSelection"]
  locale?: LocaleType
}

export function OrderProductGrid({
  warehouseId,
  onViewProductDetails,
  hideTotalValue: _hideTotalValue = false,
  dictionary,
  locale,
}: OrderProductGridProps) {
  const [products, setProducts] = React.useState<ProductStockForOrder[]>([])
  const [categories, setCategories] = React.useState<
    Array<{ id: number; name: string; slug: string }>
  >([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [hasMore, setHasMore] = React.useState(true)

  const debouncedSearch = useDebounce(search, 300)

  const resolvedLocale = locale ?? "en"

  const searchDictionary = dictionary?.search
  const filtersDictionary = dictionary?.filters
  const resultsDictionary = dictionary?.results
  const emptyStateDictionary = dictionary?.emptyState
  const statusesDictionary = dictionary?.statuses
  const metricsDictionary = dictionary?.metrics
  const messagesDictionary = dictionary?.messages
  const buttonsDictionary = dictionary?.buttons

  const formatTemplate = React.useCallback(
    (template: string | undefined, values: Record<string, string | number>) => {
      if (!template) return undefined

      return Object.entries(values).reduce(
        (accumulator, [key, value]) =>
          accumulator.replace(new RegExp(`{${key}}`, "g"), String(value)),
        template
      )
    },
    []
  )

  // Load categories on mount
  React.useEffect(() => {
    const loadCategories = async () => {
      try {
        const categoriesData = await getCategoriesForOrder()
        setCategories(categoriesData)
      } catch (error) {
        console.error("Failed to load categories:", error)
      }
    }
    loadCategories()
  }, [])

  // Load products
  React.useEffect(() => {
    const loadProducts = async () => {
      setLoading(true)
      try {
        // Only show 2 products initially, more products require search
        const limit = debouncedSearch || selectedCategory ? 20 : 2

        const result = await getWarehouseProductsForOrder({
          warehouseId,
          search: debouncedSearch,
          category: selectedCategory,
          page,
          limit,
        })

        if (page === 1) {
          setProducts(result.products)
        } else {
          setProducts((prev) => {
            // Filter out duplicates by checking existing product IDs
            const existingIds = new Set(prev.map((p) => p.id))
            const newProducts = result.products.filter(
              (p) => !existingIds.has(p.id)
            )
            return [...prev, ...newProducts]
          })
        }

        setHasMore(page < result.pagination.totalPages)
      } catch (error) {
        console.error("Failed to load products:", error)
        toast.error(messagesDictionary?.loadFailed ?? "Failed to load products")
      } finally {
        setLoading(false)
      }
    }

    loadProducts()
  }, [
    warehouseId,
    debouncedSearch,
    selectedCategory,
    page,
    messagesDictionary?.loadFailed,
  ])

  // Reset page when filters change
  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch, selectedCategory])

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat(resolvedLocale).format(num)
  }

  const formatPrice = (value: number) =>
    formatCurrency(value, {
      locale: resolvedLocale,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const getStockStatus = (product: ProductStockForOrder) => {
    if (product.totalQuantity === 0) {
      return {
        status: "OUT_OF_STOCK",
        badge: (
          <Badge variant="destructive">
            {statusesDictionary?.outOfStock?.badge ?? "❌ No Stock"}
          </Badge>
        ),
        icon: <XCircle className="h-4 w-4 text-red-500" />,
        borderColor: "border-red-200",
      }
    }
    if (product.totalQuantity <= 5) {
      return {
        status: "LOW_STOCK",
        badge: (
          <Badge
            variant="destructive"
            className="bg-yellow-500 hover:bg-yellow-600"
          >
            {statusesDictionary?.lowStock?.badge ?? "⚠️ Low Stock"}
          </Badge>
        ),
        icon: <AlertTriangle className="h-4 w-4 text-yellow-500" />,
        borderColor: "border-yellow-200",
      }
    }
    return {
      status: "IN_STOCK",
      badge: (
        <Badge className="bg-green-500 hover:bg-green-600">
          {statusesDictionary?.inStock?.badge ?? "✅ In Stock"}
        </Badge>
      ),
      icon: <Package className="h-4 w-4 text-green-500" />,
      borderColor: "border-green-200",
    }
  }

  const loadMore = () => {
    if (!loading && hasMore) {
      setPage((prev) => prev + 1)
    }
  }

  return (
    <div className="space-y-6">
      {/* Search and Filters — single row */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={searchDictionary?.placeholder ?? "Search products..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-8 text-sm"
          />
        </div>
        <Select
          value={selectedCategory || "all"}
          onValueChange={(value) =>
            setSelectedCategory(value === "all" ? "" : value)
          }
        >
          <SelectTrigger className="h-9 w-auto shrink-0 gap-1.5 text-sm">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <SelectValue
              placeholder={filtersDictionary?.categoryPlaceholder ?? "All"}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {filtersDictionary?.categoryPlaceholder ?? "All Categories"}
            </SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.slug}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Results Info */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {products.length === 0
            ? (resultsDictionary?.empty ?? "No products found")
            : (formatTemplate(
                products.length === 1
                  ? resultsDictionary?.count?.singular
                  : resultsDictionary?.count?.plural,
                { count: products.length }
              ) ??
              (products.length === 1
                ? "Showing 1 product"
                : `Showing ${products.length} products`))}
        </p>
      </div>

      {/* Products Grid */}
      {loading && page === 1 ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-56 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="mx-auto max-w-md">
            <Package className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">
              {emptyStateDictionary?.title ?? "No products found"}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {emptyStateDictionary?.description ??
                "Try adjusting your search criteria or filters."}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product, index) => {
              const statusConfig = getStockStatus(product)

              return (
                <div
                  key={`${product.id}-${index}`}
                  className={`group overflow-hidden rounded-lg border-2 bg-card transition-shadow duration-200 hover:shadow-md ${statusConfig.borderColor}`}
                >
                  {/* Image */}
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-gray-100">
                    {product.image ? (
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                        loading="lazy"
                        decoding="async"
                        placeholder="blur"
                        blurDataURL={BLUR_PLACEHOLDER}
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Package className="h-8 w-8 text-muted-foreground" />
                      </div>
                    )}
                    <div className="absolute right-1.5 top-1.5">
                      {statusConfig.badge}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="space-y-1.5 p-2.5">
                    <div>
                      <h3
                        className="truncate text-sm font-semibold leading-tight"
                        title={product.name}
                      >
                        {product.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {product.code}
                      </p>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {metricsDictionary?.price ?? "Price"}
                      </span>
                      <span className="font-semibold">
                        {formatPrice(product.sellingPrice)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        {metricsDictionary?.available ?? "Available"}
                      </span>
                      <span className="font-semibold text-green-600">
                        {formatNumber(product.availableQuantity)}
                      </span>
                    </div>

                    <Button
                      data-testid={`product-view-${product.id}`}
                      onClick={() => onViewProductDetails(product.id)}
                      className="w-full"
                      size="sm"
                      variant="outline"
                    >
                      <Eye className="mr-1.5 h-3.5 w-3.5" />
                      <span className="text-xs">
                        {buttonsDictionary?.viewDetails ?? "View Details"}
                      </span>
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Search Encouragement Message - Show only when displaying initial 2 products */}
          {!debouncedSearch && !selectedCategory && products.length === 2 && (
            <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                <Search className="h-4 w-4" />
                <p className="text-sm font-medium">
                  {messagesDictionary?.initialHint ??
                    "Showing 2 sample products only. Use the search above to find specific products."}
                </p>
              </div>
            </div>
          )}

          {/* Load More */}
          {hasMore && (debouncedSearch || selectedCategory) && (
            <div className="flex justify-center">
              <Button
                onClick={loadMore}
                variant="outline"
                disabled={loading}
                className="min-w-32"
              >
                {loading
                  ? (buttonsDictionary?.loading ?? "Loading...")
                  : (buttonsDictionary?.loadMore ?? "Load More")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
