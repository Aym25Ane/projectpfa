"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  Package,
  RotateCcw,
  Search,
  SortAsc,
  X,
} from "lucide-react"

import { useDebounce } from "@/hooks/use-debounce"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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

interface AlertsFiltersProps {
  categories: Category[]
}

export function AlertsFilters({ categories }: AlertsFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [search, setSearch] = React.useState(searchParams.get("search") || "")
  const [selectedCategory, setSelectedCategory] = React.useState(
    searchParams.get("category") || "all"
  )
  const [selectedAlertLevel, setSelectedAlertLevel] = React.useState(
    searchParams.get("alertLevel") || "all"
  )
  const [sortBy, setSortBy] = React.useState(
    searchParams.get("sort") || "alertLevel"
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

    if (selectedAlertLevel && selectedAlertLevel !== "all") {
      params.set("alertLevel", selectedAlertLevel)
    } else {
      params.delete("alertLevel")
    }

    if (sortBy && sortBy !== "alertLevel") {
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
  }, [
    debouncedSearch,
    selectedCategory,
    selectedAlertLevel,
    sortBy,
    orderBy,
    router,
    searchParams,
  ])

  const clearAllFilters = () => {
    setSearch("")
    setSelectedCategory("all")
    setSelectedAlertLevel("all")
    setSortBy("alertLevel")
    setOrderBy("asc")
    router.replace(window.location.pathname)
  }

  const hasActiveFilters =
    search ||
    selectedCategory !== "all" ||
    selectedAlertLevel !== "all" ||
    sortBy !== "alertLevel" ||
    orderBy !== "asc"

  const alertLevelOptions = [
    { value: "all", label: "All Alerts", color: "bg-gray-500" },
    { value: "out-of-stock", label: "Out of Stock", color: "bg-red-500" },
    { value: "low-stock", label: "Low Stock", color: "bg-yellow-500" },
  ]

  const sortOptions = [
    { value: "alertLevel-asc", label: "Most Critical First" },
    { value: "name-asc", label: "Name (A-Z)" },
    { value: "name-desc", label: "Name (Z-A)" },
    { value: "quantity-asc", label: "Lowest Stock" },
    { value: "quantity-desc", label: "Highest Stock" },
    { value: "value-desc", label: "Highest Value" },
    { value: "value-asc", label: "Lowest Value" },
  ]

  return (
    <Card>
      <CardContent className="p-4 sm:p-6 space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
            <h3 className="font-semibold text-sm sm:text-base">
              Filter Alerts
            </h3>
          </div>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              className="gap-2 w-full sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" />
              Clear All
            </Button>
          )}
        </div>

        {/* Search and Primary Filters */}
        <div className="space-y-3 sm:space-y-0 sm:flex sm:flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Input */}
          <div className="relative w-full lg:flex-1 lg:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search products, codes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 text-sm"
            />
          </div>

          {/* Filter Controls - Stack on mobile, row on larger screens */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 lg:gap-2">
            {/* Alert Level Filter */}
            <Select
              value={selectedAlertLevel}
              onValueChange={setSelectedAlertLevel}
            >
              <SelectTrigger className="w-full">
                <AlertTriangle className="mr-2 h-4 w-4 flex-shrink-0" />
                <SelectValue placeholder="Alert Level" />
              </SelectTrigger>
              <SelectContent>
                {alertLevelOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex items-center gap-2">
                      <div className={`h-2 w-2 rounded-full ${option.color}`} />
                      <span className="truncate">{option.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Category Filter */}
            <Select
              value={selectedCategory}
              onValueChange={setSelectedCategory}
            >
              <SelectTrigger className="w-full">
                <Package className="mr-2 h-4 w-4 flex-shrink-0" />
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.slug}>
                    <span className="truncate">{category.name}</span>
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
              <SelectTrigger className="w-full sm:col-span-2 lg:col-span-1">
                <SortAsc className="mr-2 h-4 w-4 flex-shrink-0" />
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    <span className="truncate">{option.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Active Filters Display */}
        {hasActiveFilters && (
          <div className="space-y-2 sm:space-y-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground">
              <Badge
                variant="outline"
                className="h-3 w-3 sm:h-4 sm:w-4 rounded-full p-0 text-xs"
              >
                {
                  [
                    search,
                    selectedCategory !== "all" ? selectedCategory : null,
                    selectedAlertLevel !== "all" ? selectedAlertLevel : null,
                  ].filter(Boolean).length
                }
              </Badge>
              Active Filters
            </div>

            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {search && (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <Search className="h-3 w-3" />
                  <span className="truncate max-w-[100px] sm:max-w-none">
                    {search}
                  </span>
                  <button
                    onClick={() => setSearch("")}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}

              {selectedCategory !== "all" && (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <Package className="h-3 w-3" />
                  <span className="truncate max-w-[80px] sm:max-w-none">
                    {categories.find((c) => c.slug === selectedCategory)
                      ?.name || selectedCategory}
                  </span>
                  <button
                    onClick={() => setSelectedCategory("all")}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}

              {selectedAlertLevel !== "all" && (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <AlertTriangle className="h-3 w-3" />
                  <span className="truncate max-w-[80px] sm:max-w-none">
                    {alertLevelOptions.find(
                      (s) => s.value === selectedAlertLevel
                    )?.label || selectedAlertLevel}
                  </span>
                  <button
                    onClick={() => setSelectedAlertLevel("all")}
                    className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}

              {(sortBy !== "alertLevel" || orderBy !== "asc") && (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <SortAsc className="h-3 w-3" />
                  <span className="truncate max-w-[80px] sm:max-w-none">
                    {sortOptions.find((s) => s.value === `${sortBy}-${orderBy}`)
                      ?.label || `${sortBy} ${orderBy}`}
                  </span>
                  <button
                    onClick={() => {
                      setSortBy("alertLevel")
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
