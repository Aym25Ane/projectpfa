"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Filter, Search, X } from "lucide-react"

import type { ProductSearchParams } from "../types"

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

interface ProductBrowserFiltersProps {
  categories: Category[]
  searchParams: ProductSearchParams
}

export function ProductBrowserFilters({
  categories,
  searchParams,
}: ProductBrowserFiltersProps) {
  const router = useRouter()
  const urlSearchParams = useSearchParams()

  const updateSearchParams = (updates: Partial<ProductSearchParams>) => {
    const params = new URLSearchParams(urlSearchParams.toString())

    // POS browse does not support pagination controls; prevent stale values
    // (e.g. perPage=14) from silently truncating the product grid.
    params.delete("page")
    params.delete("perPage")

    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, value.toString())
      } else {
        params.delete(key)
      }
    })

    router.push(`?${params.toString()}`)
  }

  const debouncedSearch = useDebouncedCallback((value: string) => {
    updateSearchParams({ search: value || undefined })
  }, 300)

  const clearFilters = () => {
    const params = new URLSearchParams()
    router.push(`?${params.toString()}`)
  }

  const hasActiveFilters = !!(searchParams.search || searchParams.categoryId)

  return (
    <div className="space-y-4">
      {/* Compact single-row filter controls */}
      <div className="flex gap-3">
        {/* Search - Takes more space */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            className="pl-10 h-12" // Slightly smaller for compact layout
            defaultValue={searchParams.search}
            onChange={(e) => debouncedSearch(e.target.value)}
          />
        </div>

        {/* Category Filter */}
        <Select
          value={searchParams.categoryId?.toString() || "all"}
          onValueChange={(value) =>
            updateSearchParams({
              categoryId: value === "all" ? undefined : parseInt(value),
            })
          }
        >
          <SelectTrigger className="w-48 h-12">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id.toString()}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Clear Filters */}
        {hasActiveFilters && (
          <Button
            variant="outline"
            onClick={clearFilters}
            className="h-12 px-4"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
          <Filter className="h-4 w-4" />
          <span className="font-medium">Active filters:</span>
          <div className="flex items-center gap-2 flex-wrap">
            {searchParams.search && (
              <span className="bg-muted px-3 py-1 rounded-full text-sm font-medium">
                Search: &quot;{searchParams.search}&quot;
              </span>
            )}
            {searchParams.categoryId && (
              <span className="bg-muted px-3 py-1 rounded-full text-sm font-medium">
                Category:{" "}
                {categories.find((c) => c.id === searchParams.categoryId)?.name}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
