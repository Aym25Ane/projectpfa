"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type {
  DynamicIconNameType,
  LocaleType,
  SellerDashboardDictionary,
} from "@/types"

import { cn } from "@/lib/utils"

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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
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

// Quick filter chip component
function FilterChip({
  active,
  onClick,
  children,
  icon,
  variant = "default",
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  icon?: DynamicIconNameType
  variant?: "default" | "trending" | "success" | "warning" | "danger"
}) {
  const variantStyles = {
    default: active
      ? "bg-primary text-primary-foreground border-primary shadow-sm"
      : "bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground",
    trending: active
      ? "bg-gradient-to-r from-orange-500 to-pink-500 text-white border-transparent shadow-sm"
      : "bg-background text-muted-foreground border-border hover:border-orange-300",
    success: active
      ? "bg-emerald-500 text-white border-emerald-500 shadow-sm"
      : "bg-background text-muted-foreground border-border hover:border-emerald-300",
    warning: active
      ? "bg-amber-500 text-white border-amber-500 shadow-sm"
      : "bg-background text-muted-foreground border-border hover:border-amber-300",
    danger: active
      ? "bg-red-500 text-white border-red-500 shadow-sm"
      : "bg-background text-muted-foreground border-border hover:border-red-300",
  }

  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-full border transition-all duration-200 whitespace-nowrap",
        variantStyles[variant]
      )}
    >
      {icon && <DynamicIcon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </button>
  )
}

export function InventoryFilters({
  categories,
  totalCount,
  currentFilters,
  dictionary,
}: InventoryFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [searchValue, setSearchValue] = React.useState(currentFilters.search)
  const [isFilterSheetOpen, setIsFilterSheetOpen] = React.useState(false)

  // Debounce search to avoid excessive API calls
  const debouncedSearch = useDebounce(searchValue, 500)

  // Update URL when debounced search changes
  const updateFilters = React.useCallback(
    (newFilters: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString())

      Object.entries(newFilters).forEach(([key, value]) => {
        if (value && value !== "all" && value !== "") {
          params.set(key, value)
        } else {
          params.delete(key)
        }
      })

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

  const activeFiltersCount = [
    currentFilters.search,
    currentFilters.category !== "all" ? currentFilters.category : null,
    currentFilters.stockLevel !== "all" ? currentFilters.stockLevel : null,
  ].filter(Boolean).length

  const hasActiveFilters =
    currentFilters.search ||
    currentFilters.category ||
    currentFilters.stockLevel !== "all"

  return (
    <div className="space-y-3">
      {/* Search Bar - Always visible, mobile optimized */}
      <div className="relative">
        <DynamicIcon
          name="Search"
          className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
        />
        <Input
          placeholder={dictionary.searchPlaceholder}
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          className="pl-10 pr-10 h-11 bg-background/80 backdrop-blur-sm border-border/50 rounded-xl text-base"
        />
        {searchValue && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0 rounded-lg"
            onClick={() => setSearchValue("")}
          >
            <DynamicIcon name="X" className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Quick Sort Chips - Horizontal scroll on mobile */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
        <FilterChip
          active={currentFilters.sort === "recommended"}
          onClick={() => updateFilters({ sort: "recommended", order: "desc" })}
          icon="Sparkles"
          variant="trending"
        >
          {dictionary.sortOptions.recommended}
        </FilterChip>

        <FilterChip
          active={currentFilters.sort === "name"}
          onClick={() => updateFilters({ sort: "name", order: "asc" })}
          icon="Type"
        >
          {dictionary.sortOptions.name}
        </FilterChip>

        <FilterChip
          active={currentFilters.sort === "price"}
          onClick={() => updateFilters({ sort: "price", order: "asc" })}
          icon="DollarSign"
        >
          {dictionary.sortOptions.price}
        </FilterChip>

        <FilterChip
          active={currentFilters.sort === "quantity"}
          onClick={() => updateFilters({ sort: "quantity", order: "desc" })}
          icon="Package"
        >
          {dictionary.sortOptions.quantity}
        </FilterChip>

        {/* More Filters Button */}
        <Sheet open={isFilterSheetOpen} onOpenChange={setIsFilterSheetOpen}>
          <SheetTrigger asChild>
            <button
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-full border transition-all duration-200 whitespace-nowrap",
                activeFiltersCount > 0
                  ? "bg-primary/10 text-primary border-primary/30"
                  : "bg-background text-muted-foreground border-border hover:border-primary/50"
              )}
            >
              <DynamicIcon name="SlidersHorizontal" className="h-3.5 w-3.5" />
              Filters
              {activeFiltersCount > 0 && (
                <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </SheetTrigger>

          <SheetContent
            side="bottom"
            className="h-auto max-h-[85vh] rounded-t-2xl"
          >
            <SheetHeader className="pb-4">
              <SheetTitle className="text-center">Filters</SheetTitle>
            </SheetHeader>

            <div className="space-y-6 pb-8">
              {/* Stock Status Quick Filters */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground">
                  {dictionary.stockStatusLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  <FilterChip
                    active={
                      !currentFilters.stockLevel ||
                      currentFilters.stockLevel === "all"
                    }
                    onClick={() => updateFilters({ stockLevel: "all" })}
                    icon="Package"
                  >
                    {dictionary.stockLevels.all}
                  </FilterChip>
                  <FilterChip
                    active={currentFilters.stockLevel === "in-stock"}
                    onClick={() => updateFilters({ stockLevel: "in-stock" })}
                    icon="Check"
                    variant="success"
                  >
                    {dictionary.stockLevels.inStock}
                  </FilterChip>
                  <FilterChip
                    active={currentFilters.stockLevel === "low-stock"}
                    onClick={() => updateFilters({ stockLevel: "low-stock" })}
                    icon="TriangleAlert"
                    variant="warning"
                  >
                    {dictionary.stockLevels.lowStock}
                  </FilterChip>
                  <FilterChip
                    active={currentFilters.stockLevel === "out-of-stock"}
                    onClick={() =>
                      updateFilters({ stockLevel: "out-of-stock" })
                    }
                    icon="CircleX"
                    variant="danger"
                  >
                    {dictionary.stockLevels.outOfStock}
                  </FilterChip>
                </div>
              </div>

              {/* Category Select */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground">
                  {dictionary.categoryLabel}
                </label>
                <Select
                  value={currentFilters.category || "all"}
                  onValueChange={(value) => updateFilters({ category: value })}
                >
                  <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-border/50">
                    <SelectValue placeholder={dictionary.allCategories} />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl max-h-[300px]">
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

              {/* Sort Order */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground">
                  {dictionary.orderLabel}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant={
                      currentFilters.order === "asc" ? "default" : "outline"
                    }
                    className="h-12 rounded-xl"
                    onClick={() => updateFilters({ order: "asc" })}
                  >
                    <DynamicIcon name="ArrowUp" className="h-4 w-4 mr-2" />
                    {dictionary.orderOptions.asc}
                  </Button>
                  <Button
                    variant={
                      currentFilters.order === "desc" ? "default" : "outline"
                    }
                    className="h-12 rounded-xl"
                    onClick={() => updateFilters({ order: "desc" })}
                  >
                    <DynamicIcon name="ArrowDown" className="h-4 w-4 mr-2" />
                    {dictionary.orderOptions.desc}
                  </Button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    className="flex-1 h-12 rounded-xl"
                    onClick={() => {
                      clearAllFilters()
                      setIsFilterSheetOpen(false)
                    }}
                  >
                    <DynamicIcon name="RotateCcw" className="h-4 w-4 mr-2" />
                    {dictionary.resetFilters}
                  </Button>
                )}
                <Button
                  className="flex-1 h-12 rounded-xl"
                  onClick={() => setIsFilterSheetOpen(false)}
                >
                  <DynamicIcon name="Check" className="h-4 w-4 mr-2" />
                  Apply
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Active Filters Pills */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          {currentFilters.search && (
            <Badge
              variant="secondary"
              className="rounded-full pl-2 pr-1 py-1 gap-1 bg-primary/10 text-primary border-0"
            >
              <DynamicIcon name="Search" className="h-3 w-3" />
              <span className="max-w-[100px] truncate">
                &quot;{currentFilters.search}&quot;
              </span>
              <button
                onClick={() => {
                  setSearchValue("")
                  updateFilters({ search: "" })
                }}
                className="ml-1 p-0.5 rounded-full hover:bg-primary/20"
              >
                <DynamicIcon name="X" className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {currentFilters.category && currentFilters.category !== "all" && (
            <Badge
              variant="secondary"
              className="rounded-full pl-2 pr-1 py-1 gap-1 bg-blue-500/10 text-blue-600 dark:text-blue-400 border-0"
            >
              <DynamicIcon name="Tag" className="h-3 w-3" />
              <span className="max-w-[100px] truncate">
                {categories.find((c) => c.slug === currentFilters.category)
                  ?.name || currentFilters.category}
              </span>
              <button
                onClick={() => updateFilters({ category: "all" })}
                className="ml-1 p-0.5 rounded-full hover:bg-blue-500/20"
              >
                <DynamicIcon name="X" className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {currentFilters.stockLevel && currentFilters.stockLevel !== "all" && (
            <Badge
              variant="secondary"
              className={cn(
                "rounded-full pl-2 pr-1 py-1 gap-1 border-0",
                currentFilters.stockLevel === "in-stock" &&
                  "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                currentFilters.stockLevel === "low-stock" &&
                  "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                currentFilters.stockLevel === "out-of-stock" &&
                  "bg-red-500/10 text-red-600 dark:text-red-400"
              )}
            >
              <DynamicIcon
                name={
                  currentFilters.stockLevel === "in-stock"
                    ? "Check"
                    : currentFilters.stockLevel === "low-stock"
                      ? "TriangleAlert"
                      : "CircleX"
                }
                className="h-3 w-3"
              />
              <span>
                {
                  dictionary.stockLevels[
                    currentFilters.stockLevel === "in-stock"
                      ? "inStock"
                      : currentFilters.stockLevel === "low-stock"
                        ? "lowStock"
                        : "outOfStock"
                  ]
                }
              </span>
              <button
                onClick={() => updateFilters({ stockLevel: "all" })}
                className="ml-1 p-0.5 rounded-full hover:bg-current/20"
              >
                <DynamicIcon name="X" className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {/* Clear all button */}
          <button
            onClick={clearAllFilters}
            className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Results count - subtle */}
      {totalCount !== undefined && (
        <p className="text-xs text-muted-foreground">
          {totalCount} {totalCount === 1 ? "product" : "products"} found
        </p>
      )}
    </div>
  )
}
