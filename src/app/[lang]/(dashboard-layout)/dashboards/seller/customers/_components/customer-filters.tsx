"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search, X } from "lucide-react"

import type {
  SellerCustomersActivity,
  SellerCustomersSearch,
  SellerCustomersSegment,
  SellerCustomersSort,
} from "../_lib/types"
import type { SellerDashboardDictionary } from "@/types"

import { cn } from "@/lib/utils"

import { useDebounce } from "@/hooks/use-debounce"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface CustomerFiltersProps {
  dictionary: SellerDashboardDictionary["customers"]["filters"]
  totalCount: number
  filters: SellerCustomersSearch
}

const segmentOrder: SellerCustomersSegment[] = [
  "all",
  "repeat",
  "new",
  "inactive",
  "blacklisted",
  "at-risk",
]

function SegmentChip({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center rounded-sm border px-2.5 text-[11px] font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background text-muted-foreground hover:text-foreground dark:border-white/10 dark:bg-slate-950/80"
      )}
    >
      {children}
    </button>
  )
}

export function CustomerFilters({
  dictionary,
  totalCount,
  filters,
}: CustomerFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [searchValue, setSearchValue] = React.useState(filters.search ?? "")
  const debouncedSearch = useDebounce(searchValue, 350)

  const updateParams = React.useCallback(
    (updates: Partial<Record<keyof SellerCustomersSearch, string | number>>) => {
      const params = new URLSearchParams(searchParams.toString())

      Object.entries(updates).forEach(([key, value]) => {
        if (
          value === undefined ||
          value === null ||
          value === "" ||
          value === "all" ||
          (key === "page" && Number(value) === 1) ||
          (key === "perPage" && Number(value) === 12)
        ) {
          params.delete(key)
          return
        }

        params.set(key, String(value))
      })

      if (!("customerId" in updates)) {
        params.delete("customerId")
      }

      if (!("page" in updates)) {
        params.delete("page")
      }

      router.push(`${pathname}?${params.toString()}`)
    },
    [pathname, router, searchParams]
  )

  React.useEffect(() => {
    if ((filters.search ?? "") !== debouncedSearch) {
      updateParams({ search: debouncedSearch })
    }
  }, [debouncedSearch, filters.search, updateParams])

  const segmentLabels = dictionary.segments
  const sortLabels = dictionary.sorts
  const activityLabels = dictionary.activities

  return (
    <div className="space-y-1.5">
      <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder={dictionary.searchPlaceholder}
            className="h-7 rounded-sm border-border bg-background pl-8 pr-8 text-[11px] dark:border-white/10 dark:bg-slate-950/80"
          />
          {searchValue ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2 rounded-sm"
              onClick={() => setSearchValue("")}
            >
              <X className="h-3 w-3" />
            </Button>
          ) : null}
        </div>

        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          {segmentOrder.map((segment) => (
            <SegmentChip
              key={segment}
              active={filters.segment === segment}
              onClick={() =>
                updateParams({ segment, page: 1, customerId: undefined })
              }
            >
              {segmentLabels[segment]}
            </SegmentChip>
          ))}

          <Select
            value={filters.activity}
            onValueChange={(value: SellerCustomersActivity) =>
              updateParams({ activity: value, page: 1 })
            }
          >
            <SelectTrigger className="h-7 w-auto min-w-[94px] rounded-sm border-border bg-background px-2 text-[11px] dark:border-white/10 dark:bg-slate-950/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{activityLabels.all}</SelectItem>
              <SelectItem value="30d">{activityLabels["30d"]}</SelectItem>
              <SelectItem value="90d">{activityLabels["90d"]}</SelectItem>
              <SelectItem value="over90d">{activityLabels.over90d}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filters.sort}
            onValueChange={(value: SellerCustomersSort) =>
              updateParams({ sort: value, page: 1 })
            }
          >
            <SelectTrigger className="h-7 w-auto min-w-[94px] rounded-sm border-border bg-background px-2 text-[11px] dark:border-white/10 dark:bg-slate-950/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">{sortLabels.recent}</SelectItem>
              <SelectItem value="revenue">{sortLabels.revenue}</SelectItem>
              <SelectItem value="orders">{sortLabels.orders}</SelectItem>
              <SelectItem value="name">{sortLabels.name}</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={String(filters.perPage)}
            onValueChange={(value) =>
              updateParams({ perPage: Number(value), page: 1 })
            }
          >
            <SelectTrigger className="h-7 w-auto min-w-[94px] rounded-sm border-border bg-background px-2 text-[11px] dark:border-white/10 dark:bg-slate-950/80">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="12">12 per page</SelectItem>
              <SelectItem value="24">24 per page</SelectItem>
              <SelectItem value="36">36 per page</SelectItem>
              <SelectItem value="48">48 per page</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex h-7 items-center rounded-sm border border-border bg-card px-2 text-[11px] text-muted-foreground dark:border-white/10 dark:bg-slate-950/80">
            {totalCount} {dictionary.matchesLabel}
          </div>
        </div>
      </div>
    </div>
  )
}
