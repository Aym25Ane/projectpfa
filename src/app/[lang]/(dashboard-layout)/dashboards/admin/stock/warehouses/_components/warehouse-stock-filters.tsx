"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Filter, Search, X } from "lucide-react"

import type { WarehouseStockSearchParams } from "../types"

import { useDebouncedCallback } from "@/hooks/use-debounced-callback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Category {
  id: number
  name: string
  slug: string
}

interface WarehouseStockFiltersProps {
  categories: Category[]
  searchParams: WarehouseStockSearchParams
}

export function WarehouseStockFilters({
  categories,
  searchParams,
}: WarehouseStockFiltersProps) {
  const router = useRouter()
  const urlSearchParams = useSearchParams()

  const updateSearchParams = (updates: Partial<WarehouseStockSearchParams>) => {
    const params = new URLSearchParams(urlSearchParams.toString())

    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    })

    // Reset page when filters change
    if (Object.keys(updates).some((key) => key !== "page")) {
      params.delete("page")
    }

    router.push(`?${params.toString()}`)
  }

  const debouncedSearch = useDebouncedCallback((value: string) => {
    updateSearchParams({ search: value || undefined })
  }, 300)

  const clearFilters = () => {
    const params = new URLSearchParams()
    const warehouseId = urlSearchParams.get("warehouseId")
    if (warehouseId) {
      params.set("warehouseId", warehouseId)
    }
    router.push(`?${params.toString()}`)
  }

  const hasActiveFilters = !!(
    searchParams.search ||
    searchParams.category ||
    (searchParams.stockLevel && searchParams.stockLevel !== "all")
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search products by name or code..."
            className="pl-9"
            defaultValue={searchParams.search}
            onChange={(e) => debouncedSearch(e.target.value)}
          />
        </div>

        {/* Category Filter */}
        <Select
          value={searchParams.category || "all"}
          onValueChange={(value) =>
            updateSearchParams({
              category: value === "all" ? undefined : value,
            })
          }
        >
          <SelectTrigger className="w-full lg:w-48">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.slug}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Stock Level Filter */}
        <Select
          value={searchParams.stockLevel || "all"}
          onValueChange={(value) =>
            updateSearchParams({ stockLevel: value as any })
          }
        >
          <SelectTrigger className="w-full lg:w-48">
            <SelectValue placeholder="Stock Level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stock Levels</SelectItem>
            <SelectItem value="in-stock">In Stock</SelectItem>
            <SelectItem value="low-stock">Low Stock</SelectItem>
            <SelectItem value="out-of-stock">Out of Stock</SelectItem>
          </SelectContent>
        </Select>

        {/* Sort */}
        <Select
          value={`${searchParams.sort || "name"}-${searchParams.order || "asc"}`}
          onValueChange={(value) => {
            const [sort, order] = value.split("-")
            updateSearchParams({ sort, order: order as "asc" | "desc" })
          }}
        >
          <SelectTrigger className="w-full lg:w-48">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name-asc">Name (A-Z)</SelectItem>
            <SelectItem value="name-desc">Name (Z-A)</SelectItem>
            <SelectItem value="quantity-desc">Stock (High-Low)</SelectItem>
            <SelectItem value="quantity-asc">Stock (Low-High)</SelectItem>
            <SelectItem value="value-desc">Value (High-Low)</SelectItem>
            <SelectItem value="value-asc">Value (Low-High)</SelectItem>
          </SelectContent>
        </Select>

        {/* Clear Filters */}
        {hasActiveFilters && (
          <Button
            variant="outline"
            onClick={clearFilters}
            className="flex items-center gap-2"
          >
            <X className="h-4 w-4" />
            Clear
          </Button>
        )}
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Filter className="h-4 w-4" />
          <span>Active filters:</span>
          <div className="flex items-center gap-2">
            {searchParams.search && (
              <span className="bg-muted px-2 py-1 rounded text-xs">
                Search: &quot;{searchParams.search}&quot;
              </span>
            )}
            {searchParams.category && (
              <span className="bg-muted px-2 py-1 rounded text-xs">
                Category:{" "}
                {categories.find((c) => c.slug === searchParams.category)?.name}
              </span>
            )}
            {searchParams.stockLevel && searchParams.stockLevel !== "all" && (
              <span className="bg-muted px-2 py-1 rounded text-xs">
                Stock: {searchParams.stockLevel.replace("-", " ")}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
