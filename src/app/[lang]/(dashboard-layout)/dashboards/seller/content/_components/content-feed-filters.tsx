"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  GraduationCap,
  ListFilter,
  Megaphone,
  Search,
  Video,
} from "lucide-react"

import { cn } from "@/lib/utils"

import { Input } from "@/components/ui/input"

const filterOptions = [
  { value: "ALL", label: "All", icon: ListFilter },
  { value: "ANNOUNCEMENT", label: "Announcements", icon: Megaphone },
  { value: "EDUCATIONAL_POST", label: "Educational", icon: GraduationCap },
  { value: "VIDEO_TUTORIAL", label: "Videos", icon: Video },
]

export function ContentFeedFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentType = searchParams.get("type") ?? "ALL"
  const currentUnread = searchParams.get("unread") === "true"
  const currentSearch = searchParams.get("q") ?? ""
  const [searchValue, setSearchValue] = React.useState(currentSearch)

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
    router.push(`?${params.toString()}`)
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
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/60" />
          <Input
            placeholder="Search content..."
            value={searchValue}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="h-8 pl-8 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={handleUnreadToggle}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors duration-150",
            currentUnread
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              currentUnread ? "bg-primary-foreground" : "bg-primary"
            )}
          />
          Unread
        </button>
      </div>
      <div className="flex items-center gap-1">
        {filterOptions.map((option) => {
          const Icon = option.icon
          const isActive = currentType === option.value
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => handleFilter(option.value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150",
                isActive
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-3 w-3" />
              <span className="hidden sm:inline">{option.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
