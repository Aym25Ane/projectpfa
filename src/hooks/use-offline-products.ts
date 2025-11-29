"use client"

/**
 * Offline Products Hook
 *
 * Provides access to cached product data from IndexedDB with
 * automatic fallback to server when online.
 */
import * as React from "react"
import { useLiveQuery } from "dexie-react-hooks"

import type {
  OfflineCategory,
  OfflineProduct,
  OfflineVariant,
} from "@/lib/offline/pos-database"

import { posDb } from "@/lib/offline/pos-database"

// ==================== Hook: useOfflineProducts ====================

interface UseOfflineProductsOptions {
  categoryId?: number
  search?: string
  enabled?: boolean
}

interface UseOfflineProductsReturn {
  products: OfflineProduct[]
  isLoading: boolean
  error: Error | null
  totalCount: number
}

export function useOfflineProducts(
  options: UseOfflineProductsOptions = {}
): UseOfflineProductsReturn {
  const { categoryId, search, enabled = true } = options
  const [error, setError] = React.useState<Error | null>(null)

  // Use Dexie's live query for reactive updates
  const products = useLiveQuery(
    async () => {
      if (!enabled) return []

      try {
        let query = posDb.products.toCollection()

        // Filter by category if specified
        if (categoryId) {
          query = posDb.products.where("categoryId").equals(categoryId)
        }

        let results = await query.toArray()

        // Filter by search if specified
        if (search) {
          const lowerSearch = search.toLowerCase()
          results = results.filter(
            (p) =>
              p.name.toLowerCase().includes(lowerSearch) ||
              p.code.toLowerCase().includes(lowerSearch)
          )
        }

        // Only return available products
        results = results.filter((p) => p.status === "AVAILABLE")

        setError(null)
        return results
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Failed to load products")
        )
        return []
      }
    },
    [categoryId, search, enabled],
    []
  )

  const totalCount = useLiveQuery(() => posDb.products.count(), [], 0)

  return {
    products: products ?? [],
    isLoading: products === undefined,
    error,
    totalCount: totalCount ?? 0,
  }
}

// ==================== Hook: useOfflineVariants ====================

interface UseOfflineVariantsOptions {
  productId: number
  warehouseId: number
  enabled?: boolean
}

interface UseOfflineVariantsReturn {
  variants: OfflineVariant[]
  isLoading: boolean
  error: Error | null
}

export function useOfflineVariants(
  options: UseOfflineVariantsOptions
): UseOfflineVariantsReturn {
  const { productId, warehouseId, enabled = true } = options
  const [error, setError] = React.useState<Error | null>(null)

  const variants = useLiveQuery(
    async () => {
      if (!enabled || !productId || !warehouseId) return []

      try {
        const results = await posDb.variants
          .where("productId")
          .equals(productId)
          .filter((v) => v.warehouseId === warehouseId && v.warehouseStock > 0)
          .toArray()

        setError(null)
        return results
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Failed to load variants")
        )
        return []
      }
    },
    [productId, warehouseId, enabled],
    []
  )

  return {
    variants: variants ?? [],
    isLoading: variants === undefined,
    error,
  }
}

// ==================== Hook: useOfflineCategories ====================

interface UseOfflineCategoriesReturn {
  categories: OfflineCategory[]
  isLoading: boolean
  error: Error | null
}

export function useOfflineCategories(): UseOfflineCategoriesReturn {
  const [error, setError] = React.useState<Error | null>(null)

  const categories = useLiveQuery(
    async () => {
      try {
        const results = await posDb.categories.orderBy("name").toArray()
        setError(null)
        return results
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Failed to load categories")
        )
        return []
      }
    },
    [],
    []
  )

  return {
    categories: categories ?? [],
    isLoading: categories === undefined,
    error,
  }
}

// ==================== Hook: useOfflineBarcodeSearch ====================

interface UseBarcodeSearchReturn {
  search: (barcode: string) => Promise<{
    found: boolean
    product?: OfflineProduct
    variant?: OfflineVariant
  }>
  isSearching: boolean
}

export function useOfflineBarcodeSearch(): UseBarcodeSearchReturn {
  const [isSearching, setIsSearching] = React.useState(false)

  const search = React.useCallback(async (barcode: string) => {
    setIsSearching(true)

    try {
      // Search for variant by barcode
      const variant = await posDb.findVariantByBarcode(barcode)

      if (!variant) {
        return { found: false }
      }

      // Get the associated product
      const product = await posDb.products.get(variant.productId)

      if (!product) {
        return { found: false }
      }

      return {
        found: true,
        product,
        variant,
      }
    } catch (error) {
      console.error("Barcode search error:", error)
      return { found: false }
    } finally {
      setIsSearching(false)
    }
  }, [])

  return {
    search,
    isSearching,
  }
}

// ==================== Hook: useProductStock ====================

interface UseProductStockReturn {
  getStock: (productId: number, variantAssignmentId?: number) => Promise<number>
  updateLocalStock: (
    variantAssignmentId: number,
    quantity: number
  ) => Promise<void>
}

export function useProductStock(warehouseId: number): UseProductStockReturn {
  const getStock = React.useCallback(
    async (
      productId: number,
      variantAssignmentId?: number
    ): Promise<number> => {
      try {
        if (variantAssignmentId) {
          const variant = await posDb.variants.get(variantAssignmentId)
          return variant?.warehouseStock ?? 0
        }

        // Get total stock for product across all variants
        const variants = await posDb.variants
          .where("productId")
          .equals(productId)
          .filter((v) => v.warehouseId === warehouseId)
          .toArray()

        return variants.reduce((sum, v) => sum + v.warehouseStock, 0)
      } catch (error) {
        console.error("Error getting stock:", error)
        return 0
      }
    },
    [warehouseId]
  )

  const updateLocalStock = React.useCallback(
    async (variantAssignmentId: number, newQuantity: number): Promise<void> => {
      try {
        await posDb.variants.update(variantAssignmentId, {
          warehouseStock: Math.max(0, newQuantity),
        })
      } catch (error) {
        console.error("Error updating stock:", error)
      }
    },
    []
  )

  return {
    getStock,
    updateLocalStock,
  }
}
