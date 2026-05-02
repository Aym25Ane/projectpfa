"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  ArrowDownAZ,
  ArrowUpAZ,
  CheckCircle2,
  DollarSign,
  LayoutGrid,
  Package,
  Search,
  SlidersHorizontal,
  Sparkles,
  Type,
  X,
  XCircle,
} from "lucide-react"

import type { SellerDashboardDictionary } from "@/types"

import { cn } from "@/lib/utils"

import { useDebounce } from "@/hooks/use-debounce"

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
}

const SORT_FILTERS = [
  {
    id: "recommended",
    icon: Sparkles,
    dictionaryKey: "recommended",
    order: "desc",
  },
  {
    id: "name",
    icon: Type,
    dictionaryKey: "name",
    order: "asc",
  },
  {
    id: "price",
    icon: DollarSign,
    dictionaryKey: "price",
    order: "asc",
  },
  {
    id: "quantity",
    icon: Package,
    dictionaryKey: "quantity",
    order: "desc",
  },
] as const

const STOCK_OPTIONS = [
  {
    id: "all",
    icon: LayoutGrid,
    dictionaryKey: "all",
    colorClassName: "text-muted-foreground",
  },
  {
    id: "in-stock",
    icon: CheckCircle2,
    dictionaryKey: "inStock",
    colorClassName: "text-success",
  },
  {
    id: "low-stock",
    icon: AlertTriangle,
    dictionaryKey: "lowStock",
    colorClassName: "text-primary",
  },
  {
    id: "out-of-stock",
    icon: XCircle,
    dictionaryKey: "outOfStock",
    colorClassName: "text-destructive",
  },
] as const

function replaceCount(template: string, count: number) {
  return template.replace("{count}", count.toString())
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
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [searchValue, setSearchValue] = React.useState(currentFilters.search)
  const [filterOpen, setFilterOpen] = React.useState(false)

  const debouncedSearch = useDebounce(searchValue, 500)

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

      const query = params.toString()
      router.push(query ? `${pathname}?${query}` : pathname)
    },
    [pathname, router, searchParams]
  )

  React.useEffect(() => {
    setSearchValue(currentFilters.search)
  }, [currentFilters.search])

  React.useEffect(() => {
    if (debouncedSearch !== currentFilters.search) {
      updateFilters({ search: debouncedSearch })
    }
  }, [currentFilters.search, debouncedSearch, updateFilters])

  const clearAllFilters = React.useCallback(() => {
    setSearchValue("")
    router.push(pathname)
  }, [pathname, router])

  const activeFilterCount = [
    currentFilters.stockLevel !== "all" ? 1 : 0,
    currentFilters.category && currentFilters.category !== "all" ? 1 : 0,
    currentFilters.order !== "asc" ? 1 : 0,
  ].reduce((total, value) => total + value, 0)

  const resultCountLabel =
    totalCount === undefined
      ? null
      : replaceCount(
          totalCount === 1
            ? dictionary.resultsFound.singular
            : dictionary.resultsFound.plural,
          totalCount
        )

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-1.5">
        <div className="rounded-xl border border-border/70 bg-card/95 p-1.5 shadow-[0_14px_40px_-24px_color-mix(in_oklab,var(--color-foreground)_22%,transparent)] backdrop-blur">
          <div className="flex items-center gap-1.5 rounded-lg bg-background/80 px-3 py-1.5">
            <button
              type="button"
              className="flex min-w-0 flex-1 cursor-text items-center gap-2"
              onClick={() => inputRef.current?.focus()}
            >
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                ref={inputRef}
                type="text"
                placeholder={dictionary.searchPlaceholder}
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/90"
              />
            </button>

            {searchValue ? (
              <button
                type="button"
                onClick={() => setSearchValue("")}
                aria-label={dictionary.clearSearch}
                className="shrink-0 rounded-full p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}

            <div className="hidden h-5 w-px shrink-0 bg-border sm:block" />

            <div className="hidden items-center gap-1 sm:flex">
              {SORT_FILTERS.map((filter) => {
                const Icon = filter.icon
                const isActive = currentFilters.sort === filter.id
                return (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() =>
                      updateFilters({ sort: filter.id, order: filter.order })
                    }
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                      isActive
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{dictionary.sortOptions[filter.dictionaryKey]}</span>
                  </button>
                )
              })}
            </div>

            <div className="hidden h-5 w-px shrink-0 bg-border sm:block" />

            <button
              type="button"
              onClick={() => setFilterOpen((current) => !current)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                filterOpen || activeFilterCount > 0
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {dictionary.filtersLabel}
              </span>
              {activeFilterCount > 0 ? (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-foreground text-[10px] font-bold leading-none text-primary">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:hidden scrollbar-hide">
          {SORT_FILTERS.map((filter) => {
            const Icon = filter.icon
            const isActive = currentFilters.sort === filter.id
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() =>
                  updateFilters({ sort: filter.id, order: filter.order })
                }
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all",
                  isActive
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-card text-muted-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{dictionary.sortOptions[filter.dictionaryKey]}</span>
              </button>
            )
          })}
        </div>
      </div>

      {filterOpen ? (
        <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-[0_18px_48px_-28px_color-mix(in_oklab,var(--color-foreground)_22%,transparent)]">
          <div className="grid divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="flex flex-col gap-3 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {dictionary.stockStatusLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                {STOCK_OPTIONS.map((option) => {
                  const Icon = option.icon
                  const isActive = currentFilters.stockLevel === option.id

                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => updateFilters({ stockLevel: option.id })}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                        isActive
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-3.5 w-3.5",
                          !isActive && option.colorClassName
                        )}
                      />
                      <span>
                        {dictionary.stockLevels[option.dictionaryKey]}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {dictionary.categoryLabel}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => updateFilters({ category: "all" })}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                    !currentFilters.category ||
                      currentFilters.category === "all"
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  {dictionary.allCategories}
                </button>
                {categories.map((category) => {
                  const isActive = currentFilters.category === category.slug

                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => updateFilters({ category: category.slug })}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition-all",
                        isActive
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      )}
                    >
                      {category.name}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                {dictionary.orderLabel}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateFilters({ order: "asc" })}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all",
                    currentFilters.order === "asc"
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  <ArrowUpAZ className="h-3.5 w-3.5" />
                  {dictionary.orderOptions.asc}
                </button>
                <button
                  type="button"
                  onClick={() => updateFilters({ order: "desc" })}
                  className={cn(
                    "flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-all",
                    currentFilters.order === "desc"
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                  )}
                >
                  <ArrowDownAZ className="h-3.5 w-3.5" />
                  {dictionary.orderOptions.desc}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3 py-2">
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline"
            >
              {dictionary.resetFilters}
            </button>
            <button
              type="button"
              onClick={() => setFilterOpen(false)}
              className="rounded-lg bg-foreground px-4 py-1.5 text-xs font-semibold text-background transition-opacity hover:opacity-90"
            >
              {dictionary.applyFilters}
            </button>
          </div>
        </div>
      ) : null}

      {resultCountLabel ? (
        <p className="px-1 text-xs text-muted-foreground">{resultCountLabel}</p>
      ) : null}
    </div>
  )
}
