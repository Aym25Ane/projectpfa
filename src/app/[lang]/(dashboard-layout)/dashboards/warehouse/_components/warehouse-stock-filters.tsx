"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Filter, Package, Search, X } from "lucide-react"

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

interface Category {
  id: number
  name: string
  slug: string
}

interface WarehouseStockFiltersProps {
  categories: Category[]
}

export function WarehouseStockFilters({
  categories,
}: WarehouseStockFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [searchValue, setSearchValue] = React.useState(
    searchParams.get("search") || ""
  )

  const currentSearch = searchParams.get("search") || ""
  const currentCategory = searchParams.get("category") || "all"
  const currentStockLevel = searchParams.get("stockLevel") || "all"
  const currentSort = searchParams.get("sort") || "name"
  const currentOrder = searchParams.get("order") || "asc"

  const updateParams = React.useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams)

      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === "" || value === "all") {
          params.delete(key)
        } else {
          params.set(key, value)
        }
      })

      // Reset to first page when filters change
      if (Object.keys(updates).some((key) => key !== "page")) {
        params.delete("page")
      }

      router.replace(`${window.location.pathname}?${params.toString()}`)
    },
    [searchParams, router]
  )

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateParams({ search: searchValue })
  }

  const clearFilters = () => {
    setSearchValue("")
    updateParams({
      search: null,
      category: null,
      stockLevel: null,
      sort: null,
      order: null,
    })
  }

  const hasActiveFilters =
    currentSearch || currentCategory !== "all" || currentStockLevel !== "all"

  return (
    <div className="space-y-4">
      {/* Search and Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by product name or code..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="pl-9"
            />
          </div>
        </form>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
            Clear filters
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Category Filter */}
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-muted-foreground" />
          <Select
            value={currentCategory}
            onValueChange={(value) => updateParams({ category: value })}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Category" />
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
        </div>

        {/* Stock Level Filter */}
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select
            value={currentStockLevel}
            onValueChange={(value) => updateParams({ stockLevel: value })}
          >
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Stock Level" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="in-stock">In Stock</SelectItem>
              <SelectItem value="low-stock">Low Stock</SelectItem>
              <SelectItem value="out-of-stock">Out of Stock</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Sort Options */}
        <div className="flex items-center gap-2">
          <Select
            value={`${currentSort}-${currentOrder}`}
            onValueChange={(value) => {
              const [sort, order] = value.split("-")
              updateParams({ sort, order })
            }}
          >
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name-asc">Name (A-Z)</SelectItem>
              <SelectItem value="name-desc">Name (Z-A)</SelectItem>
              <SelectItem value="quantity-desc">Highest Stock</SelectItem>
              <SelectItem value="quantity-asc">Lowest Stock</SelectItem>
              <SelectItem value="value-desc">Highest Value</SelectItem>
              <SelectItem value="value-asc">Lowest Value</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            Active filters:
          </span>

          {currentSearch && (
            <Badge variant="secondary" className="gap-1">
              Search: {currentSearch}
              <Button
                variant="ghost"
                size="sm"
                className="h-3 w-3 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSearchValue("")
                  updateParams({ search: null })
                }}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}

          {currentCategory !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Category:{" "}
              {categories.find((c) => c.slug === currentCategory)?.name ||
                currentCategory}
              <Button
                variant="ghost"
                size="sm"
                className="h-3 w-3 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => updateParams({ category: null })}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}

          {currentStockLevel !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Stock: {currentStockLevel.replace("-", " ")}
              <Button
                variant="ghost"
                size="sm"
                className="h-3 w-3 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => updateParams({ stockLevel: null })}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}
