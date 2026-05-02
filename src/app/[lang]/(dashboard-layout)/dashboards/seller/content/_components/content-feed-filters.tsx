"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

import type { SellerContentHubDictionary } from "../_lib/types"

import { cn } from "@/lib/utils"

import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

interface ContentFeedFiltersProps {
  dictionary: SellerContentHubDictionary["filters"]
}

export function ContentFeedFilters({ dictionary }: ContentFeedFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentType = searchParams.get("type") ?? "ALL"
  const currentUnread = searchParams.get("unread") === "true"
  const currentSearch = searchParams.get("q") ?? ""
  const [searchValue, setSearchValue] = React.useState(currentSearch)
  const filterOptions = React.useMemo(
    () => [
      { value: "ALL", label: dictionary.all },
      { value: "ANNOUNCEMENT", label: dictionary.announcements },
      { value: "EDUCATIONAL_POST", label: dictionary.educational },
      { value: "VIDEO_TUTORIAL", label: dictionary.videos },
    ],
    [dictionary]
  )

  React.useEffect(() => {
    setSearchValue(currentSearch)
  }, [currentSearch])

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString())
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) {
        params.delete(key)
      } else {
        params.set(key, value)
      }
    }
    const query = params.toString()
    router.replace(query ? `?${query}` : window.location.pathname, {
      scroll: false,
    })
  }

  function handleFilter(value: string) {
    updateParams({
      type: value === "ALL" ? null : value,
    })
  }

  function handleUnreadToggle() {
    updateParams({
      unread: currentUnread ? null : "true",
    })
  }

  const searchTimeoutRef = React.useRef<ReturnType<typeof setTimeout>>(null)

  function handleSearchChange(value: string) {
    setSearchValue(value)
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current)
    }
    searchTimeoutRef.current = setTimeout(() => {
      updateParams({ q: value.trim() || null })
    }, 300)
  }

  return (
    <div className="sticky top-0 z-20 -mx-4 border-b border-border/60 bg-background/80 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:mx-0 sm:rounded-xl sm:border sm:border-border/60 sm:bg-card/60 sm:px-3 sm:py-2.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={dictionary.searchPlaceholder}
            value={searchValue}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="h-9 bg-background/80 pl-8 text-sm"
          />
        </div>

        <div className="-mx-1 flex flex-1 gap-1 overflow-x-auto px-1 sm:mx-0 sm:px-0">
          {filterOptions.map((option) => {
            const isActive = currentType === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleFilter(option.value)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition",
                  isActive
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>

        <label className="flex items-center justify-between gap-2 sm:justify-start">
          <span className="text-xs font-medium text-muted-foreground">
            {dictionary.unreadOnly}
          </span>
          <Switch
            checked={currentUnread}
            onCheckedChange={handleUnreadToggle}
          />
        </label>
      </div>
    </div>
  )
}
