"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight, Search } from "lucide-react"

import type { TicketStatusOption } from "../_lib/constants"

import { cn } from "@/lib/utils"

import { useDebouncedCallback } from "@/hooks/use-debounced-callback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { TICKET_STATUS_OPTIONS } from "../_lib/constants"

interface TicketFiltersProps {
  statusCounts: Record<string, number>
  selectedStatus?: string
  searchQuery?: string
  totalCount: number
  statusConfig?: readonly TicketStatusOption[]
  searchPlaceholder?: string
}

export function TicketFilters({
  statusCounts,
  selectedStatus,
  searchQuery,
  totalCount,
  statusConfig = TICKET_STATUS_OPTIONS,
  searchPlaceholder = "Search by title, description, or ticket ID",
}: TicketFiltersProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [searchValue, setSearchValue] = React.useState(searchQuery ?? "")

  React.useEffect(() => {
    setSearchValue(searchQuery ?? "")
  }, [searchQuery])

  const createQueryString = React.useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString())

      Object.entries(updates).forEach(([key, value]) => {
        if (value === null || value === "") {
          params.delete(key)
        } else {
          params.set(key, value)
        }
      })

      const queryString = params.toString()
      return queryString ? `${pathname}?${queryString}` : pathname
    },
    [pathname, searchParams]
  )

  const debouncedSearch = useDebouncedCallback((value: string) => {
    router.push(
      createQueryString({
        search: value.length ? value : null,
        page: null,
      }),
      { scroll: false }
    )
  }, 350)

  const handleStatusChange = (value: string) => {
    router.push(
      createQueryString({
        status: value === "ALL" ? null : value,
        page: null,
      }),
      { scroll: false }
    )
  }

  const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value
    setSearchValue(nextValue)
    debouncedSearch(nextValue)
  }

  const activeStatus = selectedStatus ?? "ALL"

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="relative w-full lg:max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={searchValue}
          onChange={handleSearchChange}
          placeholder={searchPlaceholder}
          className="w-full pl-9"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {statusConfig.map(({ value, label }) => {
          const key = value.toLowerCase()
          const count = value === "ALL" ? totalCount : (statusCounts[key] ?? 0)
          const isActive =
            activeStatus === value ||
            (activeStatus === undefined && value === "ALL")

          return (
            <button
              key={value}
              type="button"
              onClick={() => handleStatusChange(value)}
              className={cn(
                "group flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition",
                count === 0 && value !== "ALL"
                  ? "cursor-not-allowed border-muted bg-muted/40 text-muted-foreground/70"
                  : isActive
                    ? "border-primary/50 bg-primary text-primary-foreground shadow-sm"
                    : "border-transparent bg-muted/40 text-muted-foreground hover:border-muted hover:bg-muted hover:text-foreground"
              )}
              disabled={count === 0 && value !== "ALL"}
            >
              <span>{label}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-semibold",
                  isActive
                    ? "bg-primary-foreground/15 text-primary-foreground"
                    : "bg-background/80 text-muted-foreground"
                )}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

interface TicketPaginationControlsProps {
  pageCount: number
  currentPage: number
  totalCount: number
  showingRange: {
    from: number
    to: number
  }
  dictionary?: {
    showingRange?: string
    previous?: string
    next?: string
  }
}

export function TicketPaginationControls({
  pageCount,
  currentPage,
  totalCount,
  showingRange,
  dictionary,
}: TicketPaginationControlsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const createQueryString = React.useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString())

      if (page <= 1) {
        params.delete("page")
      } else {
        params.set("page", String(page))
      }

      const queryString = params.toString()
      return queryString ? `${pathname}?${queryString}` : pathname
    },
    [pathname, searchParams]
  )

  const goToPage = (page: number) => {
    router.push(createQueryString(page), { scroll: false })
  }

  if (pageCount <= 1) {
    return null
  }

  const showingLabel = (
    dictionary?.showingRange ?? "Showing {from} – {to} of {total} tickets"
  )
    .replace("{from}", showingRange.from.toString())
    .replace("{to}", showingRange.to.toString())
    .replace("{total}", totalCount.toString())

  return (
    <div className="flex flex-col items-center justify-between gap-4 border-t pt-4 sm:flex-row">
      <div className="text-sm text-muted-foreground">{showingLabel}</div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage <= 1}
        >
          <ChevronLeft className="mr-2 size-4" />
          {dictionary?.previous ?? "Previous"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => goToPage(currentPage + 1)}
          disabled={currentPage >= pageCount}
        >
          {dictionary?.next ?? "Next"}
          <ChevronRight className="ml-2 size-4" />
        </Button>
      </div>
    </div>
  )
}

export const ticketStatusConfig = TICKET_STATUS_OPTIONS
