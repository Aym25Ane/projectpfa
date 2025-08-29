"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { X, Search, Package, Filter, SortAsc, RotateCcw } from "lucide-react"
import { useDebounce } from "@/hooks/use-debounce"

interface Category {
  id: number
  name: string
  slug: string
}

interface WarehouseStockFiltersProps {
  categories: Category[]
}

export function WarehouseStockFilters({ categories }: WarehouseStockFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [search, setSearch] = React.useState(searchParams.get("search") || "")
  const [selectedCategory, setSelectedCategory] = React.useState(
    searchParams.get("category") || "all"
  )
  const [selectedStockLevel, setSelectedStockLevel] = React.useState(
    searchParams.get("stockLevel") || "all"
  )
  const [sortBy, setSortBy] = React.useState(
    searchParams.get("sort") || "name"
  )
  const [orderBy, setOrderBy] = React.useState(
    searchParams.get("order") || "asc"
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
    
    if (selectedStockLevel && selectedStockLevel !== "all") {
      params.set("stockLevel", selectedStockLevel)
    } else {
      params.delete("stockLevel")
    }
    
    if (sortBy && sortBy !== "name") {
      params.set("sort", sortBy)
    } else {
      params.delete("sort")
    }
    
    if (orderBy && orderBy !== "asc") {
      params.set("order", orderBy)
    } else {
      params.delete("order")
    }
    
    // Reset to first page when filters change
    params.delete("page")
    
    const newUrl = `${window.location.pathname}?${params.toString()}`
    router.replace(newUrl)
  }, [debouncedSearch, selectedCategory, selectedStockLevel, sortBy, orderBy, router, searchParams])

  const clearAllFilters = () => {
    setSearch("")
    setSelectedCategory("all")
    setSelectedStockLevel("all")
    setSortBy("name")
    setOrderBy("asc")
    router.replace(window.location.pathname)
  }

  const hasActiveFilters = search || selectedCategory !== "all" || selectedStockLevel !== "all" || sortBy !== "name" || orderBy !== "asc"

  const stockLevelOptions = [
    { value: "all", label: "All Stock Levels" },
    { value: "in-stock", label: "In Stock (5+)", color: "bg-green-500" },
    { value: "low-stock", label: "Low Stock (1-5)", color: "bg-yellow-500" },
    { value: "out-of-stock", label: "Out of Stock (0)", color: "bg-red-500" },
  ]

  const sortOptions = [
    { value: "name-asc", label: "Name (A-Z)" },
    { value: "name-desc", label: "Name (Z-A)" },
    { value: "quantity-desc", label: "Highest Stock" },
    { value: "quantity-asc", label: "Lowest Stock" },
    { value: "value-desc", label: "Highest Value" },
    { value: "value-asc", label: "Lowest Value" },
  ]

  return (
    <Card>
      <CardContent className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-muted-foreground" />
            <h3 className="font-semibold">Filters & Search</h3>
          </div>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Clear All
            </Button>
          )}
        </div>

        {/* Search and Primary Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by product name, code, or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Category Filter */}
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-48">
              <Package className="mr-2 h-4 w-4" />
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

          {/* Stock Level Filter */}
          <Select value={selectedStockLevel} onValueChange={setSelectedStockLevel}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Stock Level" />
            </SelectTrigger>
            <SelectContent>
              {stockLevelOptions.map((option) => (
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
          <Select 
            value={`${sortBy}-${orderBy}`} 
            onValueChange={(value) => {
              const [sort, order] = value.split("-")
              setSortBy(sort)
              setOrderBy(order)
            }}
          >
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
        </div>

        {/* Active Filters Display */}
        {hasActiveFilters && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Badge variant="outline" className="h-4 w-4 rounded-full p-0">
                {[search, selectedCategory !== "all" ? selectedCategory : null, selectedStockLevel !== "all" ? selectedStockLevel : null].filter(Boolean).length}
              </Badge>
              Active Filters
            </div>
            
            <div className="flex flex-wrap gap-2">
              {search && (
                <Badge variant="secondary" className="gap-1">
                  <Search className="h-3 w-3" />
                  {search}
                  <button
                    onClick={() => setSearch("")}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              
              {selectedCategory !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  <Package className="h-3 w-3" />
                  {categories.find(c => c.slug === selectedCategory)?.name || selectedCategory}
                  <button
                    onClick={() => setSelectedCategory("all")}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              
              {selectedStockLevel !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  <Filter className="h-3 w-3" />
                  {stockLevelOptions.find(s => s.value === selectedStockLevel)?.label || selectedStockLevel}
                  <button
                    onClick={() => setSelectedStockLevel("all")}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
              
              {(sortBy !== "name" || orderBy !== "asc") && (
                <Badge variant="secondary" className="gap-1">
                  <SortAsc className="h-3 w-3" />
                  {sortOptions.find(s => s.value === `${sortBy}-${orderBy}`)?.label || `${sortBy} ${orderBy}`}
                  <button
                    onClick={() => {
                      setSortBy("name")
                      setOrderBy("asc")
                    }}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
