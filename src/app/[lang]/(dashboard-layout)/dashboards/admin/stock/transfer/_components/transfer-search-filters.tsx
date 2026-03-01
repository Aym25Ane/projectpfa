"use client"

import * as React from "react"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { Filter, Search, X } from "lucide-react"

import type { LocaleType } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"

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

interface Category {
  id: number
  name: string
  slug: string
}

interface TransferSearchFiltersProps {
  categories: Category[]
}

export function TransferSearchFilters({
  categories,
}: TransferSearchFiltersProps) {
  const params = useParams()
  const locale = params.lang as LocaleType
  const router = useRouter()
  const searchParams = useSearchParams()

  const [search, setSearch] = React.useState(searchParams.get("search") || "")
  const [category, setCategory] = React.useState(
    searchParams.get("category") || ""
  )
  const [lowStock, setLowStock] = React.useState(
    searchParams.get("lowStock") === "true"
  )
  const [availableOnly, setAvailableOnly] = React.useState(
    searchParams.get("availableOnly") === "true"
  )

  const debouncedSearch = useDebounce(search, 300)

  // Track if this is the initial mount to avoid resetting pagination on load
  const isInitialMount = React.useRef(true)

  // Track previous filter values to detect actual changes
  const prevFiltersRef = React.useRef({
    search: searchParams.get("search") || "",
    category: searchParams.get("category") || "",
    lowStock: searchParams.get("lowStock") === "true",
    availableOnly: searchParams.get("availableOnly") === "true",
  })

  // Update URL when filters change
  React.useEffect(() => {
    // Skip the effect on initial mount
    if (isInitialMount.current) {
      isInitialMount.current = false
      return
    }

    const prevFilters = prevFiltersRef.current
    const filtersChanged =
      prevFilters.search !== debouncedSearch ||
      prevFilters.category !== category ||
      prevFilters.lowStock !== lowStock ||
      prevFilters.availableOnly !== availableOnly

    // Only update URL if filters actually changed
    if (!filtersChanged) {
      return
    }

    // Update prev filters ref
    prevFiltersRef.current = {
      search: debouncedSearch,
      category,
      lowStock,
      availableOnly,
    }

    const params = new URLSearchParams(searchParams.toString())

    // Handle search
    if (debouncedSearch) {
      params.set("search", debouncedSearch)
    } else {
      params.delete("search")
    }

    // Handle category
    if (category && category !== "all") {
      params.set("category", category)
    } else {
      params.delete("category")
    }

    // Handle boolean filters
    if (lowStock) {
      params.set("lowStock", "true")
    } else {
      params.delete("lowStock")
    }

    if (availableOnly) {
      params.set("availableOnly", "true")
    } else {
      params.delete("availableOnly")
    }

    // Reset to first page only when filters actually change
    params.delete("page")
    params.delete("perPage")

    router.push(`?${params.toString()}`)
  }, [debouncedSearch, category, lowStock, availableOnly, router, searchParams])

  const clearFilters = () => {
    setSearch("")
    setCategory("all")
    setLowStock(false)
    setAvailableOnly(false)
    router.push(
      ensureLocalizedPathname("/dashboards/admin/stock/transfer", locale)
    )
  }

  const hasActiveFilters =
    search || (category && category !== "all") || lowStock || availableOnly

  return (
    <div className="space-y-4">
      {/* Search and main filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        {/* Search input */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search products by name or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Category filter */}
        <Select
          value={category || undefined}
          onValueChange={(value) => setCategory(value || "")}
        >
          <SelectTrigger className="w-full md:w-48">
            <SelectValue placeholder="All Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.name}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Filter buttons */}
        <div className="flex gap-2">
          <Button
            variant={lowStock ? "default" : "outline"}
            size="sm"
            onClick={() => setLowStock(!lowStock)}
            className="whitespace-nowrap"
          >
            <Filter className="mr-2 h-4 w-4" />
            Low Stock
          </Button>

          <Button
            variant={availableOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setAvailableOnly(!availableOnly)}
            className="whitespace-nowrap"
          >
            Available Only
          </Button>
        </div>

        {/* Clear filters */}
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="mr-2 h-4 w-4" />
            Clear
          </Button>
        )}
      </div>

      {/* Active filters display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-2">
          {search && (
            <Badge variant="secondary" className="gap-1">
              Search: {search}
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => setSearch("")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}

          {category && category !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Category: {category}
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => setCategory("all")}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}

          {lowStock && (
            <Badge variant="secondary" className="gap-1">
              Low Stock
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => setLowStock(false)}
              >
                <X className="h-3 w-3" />
              </Button>
            </Badge>
          )}

          {availableOnly && (
            <Badge variant="secondary" className="gap-1">
              Available Only
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0.5 text-muted-foreground hover:text-foreground"
                onClick={() => setAvailableOnly(false)}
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
