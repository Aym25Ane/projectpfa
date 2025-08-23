"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search, Filter, SortAsc } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useDebounce } from "@/hooks/use-debounce"
import type { StockStatus } from "../types"

interface Category {
  id: number
  name: string
  slug: string
}

interface ProductSearchFiltersProps {
  categories: Category[]
}

export function ProductSearchFilters({ categories }: ProductSearchFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [search, setSearch] = React.useState(searchParams.get("search") || "")
  const [selectedCategory, setSelectedCategory] = React.useState(
    searchParams.get("category") || "all"
  )
  const [selectedStatus, setSelectedStatus] = React.useState(
    searchParams.get("status") || "all"
  )
  const [sortBy, setSortBy] = React.useState(
    searchParams.get("sort") || "name.asc"
  )

  const debouncedSearch = useDebounce(search, 300)

  // Update URL when filters change
  React.useEffect(() => {
    const params = new URLSearchParams(searchParams)
    
    if (debouncedSearch) {
      params.set("search", debouncedSearch)
    } else {
      params.delete("search")
    }
    
    if (selectedCategory && selectedCategory !== "all") {
      params.set("category", selectedCategory)
    } else {
      params.delete("category")
    }
    
    if (selectedStatus && selectedStatus !== "all") {
      params.set("status", selectedStatus)
    } else {
      params.delete("status")
    }
    
    if (sortBy && sortBy !== "name.asc") {
      params.set("sort", JSON.stringify([{ id: sortBy.split(".")[0], desc: sortBy.endsWith("desc") }]))
    } else {
      params.delete("sort")
    }
    
    // Reset to first page when filters change
    params.set("page", "1")
    
    const newUrl = `${window.location.pathname}?${params.toString()}`
    router.replace(newUrl)
  }, [debouncedSearch, selectedCategory, selectedStatus, sortBy, router, searchParams])

  const clearFilters = () => {
    setSearch("")
    setSelectedCategory("all")
    setSelectedStatus("all")
    setSortBy("name.asc")
    router.replace(window.location.pathname)
  }

  const hasActiveFilters = search || selectedCategory !== "all" || selectedStatus !== "all" || sortBy !== "name.asc"

  const statusOptions: { value: StockStatus | "all"; label: string; color?: string }[] = [
    { value: "all", label: "All Status" },
    { value: "IN_STOCK", label: "In Stock", color: "bg-green-500" },
    { value: "LOW_STOCK", label: "Low Stock", color: "bg-yellow-500" },
    { value: "OUT_OF_STOCK", label: "Out of Stock", color: "bg-red-500" },
  ]

  const sortOptions = [
    { value: "name.asc", label: "Name A-Z" },
    { value: "name.desc", label: "Name Z-A" },
    { value: "totalQuantity.desc", label: "Stock High-Low" },
    { value: "totalQuantity.asc", label: "Stock Low-High" },
    { value: "totalValue.desc", label: "Value High-Low" },
    { value: "totalValue.asc", label: "Value Low-High" },
    { value: "variantCount.desc", label: "Most Variants" },
    { value: "variantCount.asc", label: "Least Variants" },
  ]

  return (
    <div className="space-y-4">
      {/* Search and Primary Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {/* Search Input */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Category Filter */}
        <Select value={selectedCategory} onValueChange={setSelectedCategory}>
          <SelectTrigger className="w-48">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Category" />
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

        {/* Status Filter */}
        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <div className="flex items-center gap-2">
                  {option.color && (
                    <div className={`h-2 w-2 rounded-full ${option.color}`} />
                  )}
                  {option.label}
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Sort Options */}
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-44">
            <SortAsc className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            {sortOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Clear Filters */}
        {hasActiveFilters && (
          <Button variant="outline" onClick={clearFilters} size="sm">
            Clear
          </Button>
        )}
      </div>

      {/* Active Filters Display */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Active filters:</span>
          
          {search && (
            <Badge variant="secondary" className="gap-1">
              Search: {search}
              <button
                onClick={() => setSearch("")}
                className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
              >
                ×
              </button>
            </Badge>
          )}
          
          {selectedCategory !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Category: {categories.find(c => c.id.toString() === selectedCategory)?.name || selectedCategory}
              <button
                onClick={() => setSelectedCategory("all")}
                className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
              >
                ×
              </button>
            </Badge>
          )}
          
          {selectedStatus !== "all" && (
            <Badge variant="secondary" className="gap-1">
              Status: {statusOptions.find(s => s.value === selectedStatus)?.label || selectedStatus}
              <button
                onClick={() => setSelectedStatus("all")}
                className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
              >
                ×
              </button>
            </Badge>
          )}
          
          {sortBy !== "name.asc" && (
            <Badge variant="secondary" className="gap-1">
              Sort: {sortOptions.find(s => s.value === sortBy)?.label || sortBy}
              <button
                onClick={() => setSortBy("name.asc")}
                className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
              >
                ×
              </button>
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}
