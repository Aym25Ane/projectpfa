"use client"

import * as React from "react"
import Image from "next/image"
import { parseAsString, useQueryState } from "nuqs"
import { toast } from "sonner"
import { Loader2, Package, Search } from "lucide-react"

import type { ReturnItem, VariantStockSummary } from "../types"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useDebounce } from "@/hooks/use-debounce"
import {
  getAvailablePurchasesForReturn,
  searchProductsForReturn,
} from "../_lib/queries"
import { ProductVariantsDialog } from "./product-variants-dialog"

const INITIAL_PRODUCTS_LIMIT = 12
const SEARCH_RESULTS_LIMIT = 40
const SEARCH_QUERY_KEY = "return-search"
const SEARCH_DEBOUNCE_MS = 250

interface ManualPurchaseSelectorProps {
  onItemSelected: (item: ReturnItem) => void
  cart: ReturnItem[]
}

interface ProductListState {
  items: VariantStockSummary[]
  source: "initial" | "search"
}

export function ManualPurchaseSelector({
  onItemSelected,
  cart,
}: ManualPurchaseSelectorProps) {
  const [searchValue, setSearchValue] = useQueryState(
    SEARCH_QUERY_KEY,
    parseAsString
      .withDefault("")
      .withOptions({ history: "replace", shallow: true, throttleMs: 150 })
  )
  const [searchInput, setSearchInput] = React.useState(searchValue)
  const debouncedSearchInput = useDebounce(searchInput, SEARCH_DEBOUNCE_MS)
  const normalizedSearch = React.useMemo(
    () => debouncedSearchInput.trim(),
    [debouncedSearchInput]
  )

  const initialProductsRef = React.useRef<VariantStockSummary[]>([])
  const [productState, setProductState] = React.useState<ProductListState>(() => ({
    items: [],
    source: "initial",
  }))
  const [isInitialLoading, setIsInitialLoading] = React.useState(true)
  const [isSearching, setIsSearching] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const requestIdRef = React.useRef(0)

  React.useEffect(() => {
    if (searchValue === searchInput) {
      return
    }
    setSearchInput(searchValue)
  }, [searchValue])

  React.useEffect(() => {
    const normalizedValue = searchValue.trim()
    if (!normalizedSearch && !normalizedValue) {
      return
    }
    if (normalizedSearch === normalizedValue) {
      return
    }
    void setSearchValue(
      normalizedSearch.length > 0 ? normalizedSearch : null
    )
  }, [normalizedSearch, searchValue, setSearchValue])

  React.useEffect(() => {
    let isActive = true

    async function loadInitialProducts() {
      setIsInitialLoading(true)
      setErrorMessage(null)

      try {
        const result = await getAvailablePurchasesForReturn(
          INITIAL_PRODUCTS_LIMIT
        )

        if (!isActive) {
          return
        }

        if (!result.success) {
          throw new Error(result.error ?? "Failed to load available products")
        }

        const items = [...result.products].sort((a, b) =>
          a.productName.localeCompare(b.productName)
        )

        initialProductsRef.current = items
        setProductState({ items, source: "initial" })
      } catch (error) {
        if (!isActive) {
          return
        }
        console.error({ loadReturnProductsError: error })
        setProductState({ items: [], source: "initial" })
        setErrorMessage("Failed to load available products")
        toast.error("Failed to load available products")
      } finally {
        if (isActive) {
          setIsInitialLoading(false)
        }
      }
    }

    void loadInitialProducts()

    return () => {
      isActive = false
    }
  }, [])

  React.useEffect(() => {
    if (!normalizedSearch) {
      setProductState({
        items: initialProductsRef.current,
        source: "initial",
      })
      if (initialProductsRef.current.length > 0) {
        setErrorMessage(null)
      }
      setIsSearching(false)
      return
    }

    const currentRequest = requestIdRef.current + 1
    requestIdRef.current = currentRequest
    setIsSearching(true)
    setErrorMessage(null)

    let isCancelled = false

    async function runSearch() {
      try {
        const result = await searchProductsForReturn(
          normalizedSearch,
          SEARCH_RESULTS_LIMIT
        )

        if (isCancelled || requestIdRef.current !== currentRequest) {
          return
        }

        if (!result.success) {
          throw new Error(result.error ?? "Unable to fetch search results")
        }

        const items = [...result.products].sort((a, b) =>
          a.productName.localeCompare(b.productName)
        )

        setProductState({ items, source: "search" })
        setErrorMessage(
          items.length === 0
            ? `No products found matching "${normalizedSearch}"`
            : null
        )
      } catch (error) {
        if (isCancelled || requestIdRef.current !== currentRequest) {
          return
        }
        console.error({ searchReturnProductsError: error })
        setProductState({ items: [], source: "search" })
        setErrorMessage("Search failed. Please try again.")
      } finally {
        if (!isCancelled && requestIdRef.current === currentRequest) {
          setIsSearching(false)
        }
      }
    }

    void runSearch()

    return () => {
      isCancelled = true
    }
  }, [normalizedSearch])

  const totalAvailableItems = React.useMemo(() => {
    return productState.items.reduce(
      (sum, product) => sum + product.totalAvailable,
      0
    )
  }, [productState.items])

  const cartQuantity = React.useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0)
  }, [cart])

  if (isInitialLoading && productState.items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            Manual Product Selection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-8">
            <div className="h-6 w-6 animate-spin rounded-full border border-border border-t-foreground" />
            <span className="ml-2 text-sm">Loading products...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  const totalProducts = productState.items.length
  const showSearchBadge = productState.source === "search"

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="h-5 w-5" />
          Manual Product Selection
          <Badge variant="secondary" className="ml-auto">
            {totalProducts} product{totalProducts === 1 ? "" : "s"}
          </Badge>
          {showSearchBadge && <Badge variant="outline">Filtered</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by product name or code..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="pl-10"
          />
          {isSearching && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>

        {errorMessage && (
          <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </div>
        )}

        <div className="grid max-h-[420px] gap-3 overflow-y-auto">
          {productState.items.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              {normalizedSearch
                ? `No products found matching "${normalizedSearch}"`
                : "No products available for return"}
            </div>
          ) : (
            productState.items.map((product) => (
              <Card
                key={product.productId}
                className="transition-colors hover:bg-muted/50"
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="flex-shrink-0">
                      {product.productImages.length > 0 ? (
                        <div className="relative h-16 w-16 overflow-hidden rounded-lg bg-muted">
                          <Image
                            src={product.productImages[0]}
                            alt={product.productName}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        </div>
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-muted">
                          <Package className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <h3 className="truncate font-medium">
                          {product.productName}
                        </h3>
                        <Badge variant="outline" className="text-xs">
                          {product.productCode}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground md:grid-cols-4">
                        <div>
                          <span className="font-medium">Available:</span>{" "}
                          {product.totalAvailable}
                        </div>
                        <div>
                          <span className="font-medium">Variants:</span>{" "}
                          {product.variantCount}
                        </div>
                        <div>
                          <span className="font-medium">Avg Price:</span> $
                          {product.averageUnitPrice.toFixed(2)}
                        </div>
                        <div>
                          <span className="font-medium">Total Value:</span> $
                          {(
                            product.totalAvailable * product.averageUnitPrice
                          ).toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="ml-4 flex items-center gap-2">
                      <ProductVariantsDialog
                        productId={product.productId}
                        productName={product.productName}
                        productCode={product.productCode}
                        totalAvailable={product.totalAvailable}
                        onAddToCart={onItemSelected}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <div className="pt-4 text-sm text-muted-foreground">
          <div className="flex justify-between">
            <span>Total Products:</span>
            <span>{totalProducts}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Items Available:</span>
            <span>{totalAvailableItems}</span>
          </div>
          <div className="flex justify-between">
            <span>Items in Cart:</span>
            <span>{cartQuantity}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
