"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { LocaleType, SellerDashboardDictionary } from "@/types"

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
import { DynamicIcon } from "@/components/dynamic-icon"

interface InventoryFiltersProps {
  categories: Array<{
    id: number
    name: string
    slug: string
  }>
  totalCount?: number
  currentFilters: {
    search: string
    category: string
    stockLevel: string
    sort: string
    order: string
  }
  dictionary: SellerDashboardDictionary["inventory"]["filters"]
  locale: LocaleType
}

export function InventoryFilters({
  categories,
  currentFilters,
  dictionary,
}: InventoryFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [searchValue, setSearchValue] = React.useState(currentFilters.search)
  const [isExpanded, setIsExpanded] = React.useState(false)

  // Debounce search to avoid excessive API calls
  const debouncedSearch = useDebounce(searchValue, 500)

  // Update URL when debounced search changes
  const updateFilters = React.useCallback(
    (newFilters: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString())

      // Update or remove filters
      Object.entries(newFilters).forEach(([key, value]) => {
        if (value && value !== "all" && value !== "") {
          params.set(key, value)
        } else {
          params.delete(key)
        }
      })

      // Reset page when filters change
      params.delete("page")

      router.push(`${pathname}?${params.toString()}`)
    },
    [pathname, router, searchParams]
  )

  React.useEffect(() => {
    if (debouncedSearch !== currentFilters.search) {
      updateFilters({ search: debouncedSearch })
    }
  }, [currentFilters.search, debouncedSearch, updateFilters])

  const clearAllFilters = React.useCallback(() => {
    const warehouseId = searchParams.get("warehouseId")
    const params = new URLSearchParams()
    if (warehouseId) {
      params.set("warehouseId", warehouseId)
    }
    setSearchValue("")
    router.push(`${pathname}?${params.toString()}`)
  }, [pathname, router, searchParams])

  const hasActiveFilters =
    currentFilters.search ||
    currentFilters.category ||
    currentFilters.stockLevel !== "all" ||
    currentFilters.sort !== "name" ||
    currentFilters.order !== "asc"

  const getStockLevelInfo = (level: string) => {
    const labels = dictionary.stockLevels
    switch (level) {
      case "in-stock":
        return {
          label: labels.inStock,
          color: "bg-primary/10 text-primary border-primary/20",
          icon: "Check" as const,
        }
      case "low-stock":
        return {
          label: labels.lowStock,
          color:
            "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-800",
          icon: "TriangleAlert" as const,
        }
      case "out-of-stock":
        return {
          label: labels.outOfStock,
          color: "bg-destructive/10 text-destructive border-destructive/20",
          icon: "X" as const,
        }
      default:
        return {
          label: labels.all,
          color: "bg-muted text-muted-foreground border-border",
          icon: "Package" as const,
        }
    }
  }

  const getSortInfo = (sort: string) => {
    const labels = dictionary.sortOptions
    switch (sort) {
      case "name":
        return { label: labels.name, icon: "Type" as const }
      case "price":
        return { label: labels.price, icon: "DollarSign" as const }
      case "quantity":
        return { label: labels.quantity, icon: "Package" as const }
      case "code":
        return { label: labels.code, icon: "Hash" as const }
      default:
        return { label: labels.name, icon: "Type" as const }
    }
  }

  const activeFiltersCount = [
    currentFilters.search,
    currentFilters.category !== "all" ? currentFilters.category : null,
    currentFilters.stockLevel !== "all" ? currentFilters.stockLevel : null,
    currentFilters.sort !== "name" ? currentFilters.sort : null,
    currentFilters.order !== "asc" ? currentFilters.order : null,
  ].filter(Boolean).length

  return (
    <div className="bg-gradient-to-br from-background via-background to-muted/30 border border-border rounded-lg  p-6 shadow-lg">
      {/* Active filters count badge */}
      {activeFiltersCount > 0 && (
        <div className="mb-4">
          <Badge className="bg-primary/10 text-primary border-primary/20 font-medium">
            {dictionary.activeFiltersCount.replace(
              "{count}",
              activeFiltersCount.toString()
            )}
          </Badge>
        </div>
      )}

      {/* Search Bar with Expand Button - Same Row */}
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <div className="absolute left-4 top-1/2 transform -translate-y-1/2 z-10">
            <DynamicIcon name="Search" className="h-5 w-5 text-primary" />
          </div>
          <Input
            placeholder={dictionary.searchPlaceholder}
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className="pl-12 pr-12 h-12 bg-background border-border focus:border-primary focus:ring-primary/20  text-foreground placeholder:text-muted-foreground shadow-sm"
          />
          {searchValue && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-2 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg"
              onClick={() => setSearchValue("")}
            >
              <DynamicIcon name="X" className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Expand/Collapse Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="h-12 w-12 text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-xl shrink-0"
          title={isExpanded ? "Hide filters" : "Show filters"}
        >
          <DynamicIcon
            name={isExpanded ? "ChevronUp" : "ChevronDown"}
            className="h-4 w-4"
          />
        </Button>
      </div>

      {/* Expandable Filter Controls */}
      <div
        className={`transition-all duration-300 ease-in-out ${isExpanded ? "max-h-96 opacity-100" : "max-h-0 opacity-0 overflow-hidden"}`}
      >
        <div className="space-y-4 pt-2">
          {/* Primary Filters Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Category Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground flex items-center gap-2">
                <DynamicIcon name="Tag" className="h-4 w-4 text-primary" />
                {dictionary.categoryLabel}
              </label>
              <Select
                value={currentFilters.category}
                onValueChange={(value) => updateFilters({ category: value })}
              >
                <SelectTrigger className="h-11 bg-background border-border focus:border-primary focus:ring-primary/20 rounded-xl">
                  <SelectValue placeholder={dictionary.allCategories} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border">
                  <SelectItem value="all" className="rounded-lg">
                    <div className="flex items-center gap-2">
                      <DynamicIcon
                        name="Grid3x3"
                        className="h-4 w-4 text-muted-foreground"
                      />
                      {dictionary.allCategories}
                    </div>
                  </SelectItem>
                  {categories.map((category) => (
                    <SelectItem
                      key={category.id}
                      value={category.slug}
                      className="rounded-lg"
                    >
                      <div className="flex items-center gap-2">
                        <DynamicIcon
                          name="Tag"
                          className="h-4 w-4 text-primary"
                        />
                        {category.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Stock Level Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground flex items-center gap-2">
                <DynamicIcon name="Package" className="h-4 w-4 text-primary" />
                {dictionary.stockStatusLabel}
              </label>
              <Select
                value={currentFilters.stockLevel}
                onValueChange={(value) => updateFilters({ stockLevel: value })}
              >
                <SelectTrigger className="h-11 bg-background border-border focus:border-primary focus:ring-primary/20 rounded-xl">
                  <SelectValue placeholder={dictionary.allStockLevels} />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border">
                  {["all", "in-stock", "low-stock", "out-of-stock"].map(
                    (level) => {
                      const info = getStockLevelInfo(level)
                      return (
                        <SelectItem
                          key={level}
                          value={level}
                          className="rounded-lg"
                        >
                          <div className="flex items-center gap-2">
                            <DynamicIcon name={info.icon} className="h-4 w-4" />
                            {info.label}
                          </div>
                        </SelectItem>
                      )
                    }
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Sort Controls Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Sort By */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground flex items-center gap-2">
                <DynamicIcon
                  name="ArrowUpDown"
                  className="h-4 w-4 text-primary"
                />
                {dictionary.sortByLabel}
              </label>
              <Select
                value={currentFilters.sort}
                onValueChange={(value) => updateFilters({ sort: value })}
              >
                <SelectTrigger className="h-11 bg-background border-border focus:border-primary focus:ring-primary/20 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border">
                  {["name", "price", "quantity", "code"].map((sort) => {
                    const info = getSortInfo(sort)
                    return (
                      <SelectItem
                        key={sort}
                        value={sort}
                        className="rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <DynamicIcon
                            name={info.icon}
                            className="h-4 w-4 text-muted-foreground"
                          />
                          {info.label}
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Sort Order */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground flex items-center gap-2">
                <DynamicIcon
                  name="ArrowUpDown"
                  className="h-4 w-4 text-primary"
                />
                {dictionary.orderLabel}
              </label>
              <Select
                value={currentFilters.order}
                onValueChange={(value) => updateFilters({ order: value })}
              >
                <SelectTrigger className="h-11 bg-background border-border focus:border-primary focus:ring-primary/20 rounded-xl">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border">
                  <SelectItem value="asc" className="rounded-lg">
                    <div className="flex items-center gap-2">
                      <DynamicIcon
                        name="ArrowUp"
                        className="h-4 w-4 text-primary"
                      />
                      {dictionary.orderOptions.asc}
                    </div>
                  </SelectItem>
                  <SelectItem value="desc" className="rounded-lg">
                    <div className="flex items-center gap-2">
                      <DynamicIcon
                        name="ArrowDown"
                        className="h-4 w-4 text-primary"
                      />
                      {dictionary.orderOptions.desc}
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Action Buttons */}
          {hasActiveFilters && (
            <div className="flex justify-end pt-2">
              <Button
                variant="outline"
                onClick={clearAllFilters}
                className="bg-background border-border text-muted-foreground hover:bg-muted hover:text-foreground hover:border-border rounded-xl px-6"
              >
                <DynamicIcon name="RotateCcw" className="h-4 w-4 mr-2" />
                {dictionary.resetFilters}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Active Filters Summary */}
      {hasActiveFilters && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="flex flex-wrap gap-2">
            {currentFilters.search && (
              <Badge className="bg-primary/10 text-primary border-primary/20 rounded-lg px-3 py-1">
                <DynamicIcon name="Search" className="h-3 w-3 mr-1" />
                &quot;{currentFilters.search}&quot;
              </Badge>
            )}
            {currentFilters.category && currentFilters.category !== "all" && (
              <Badge className="bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-800 rounded-lg px-3 py-1">
                <DynamicIcon name="Tag" className="h-3 w-3 mr-1" />
                {categories.find((c) => c.slug === currentFilters.category)
                  ?.name || currentFilters.category}
              </Badge>
            )}
            {currentFilters.stockLevel &&
              currentFilters.stockLevel !== "all" && (
                <Badge
                  className={`${getStockLevelInfo(currentFilters.stockLevel).color} rounded-lg px-3 py-1`}
                >
                  <DynamicIcon
                    name={getStockLevelInfo(currentFilters.stockLevel).icon}
                    className="h-3 w-3 mr-1"
                  />
                  {getStockLevelInfo(currentFilters.stockLevel).label}
                </Badge>
              )}
          </div>
        </div>
      )}
    </div>
  )
}
