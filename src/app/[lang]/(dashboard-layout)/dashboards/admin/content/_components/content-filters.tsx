"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const TYPE_FILTERS = [
  { label: "All", value: "" },
  { label: "Announcements", value: "ANNOUNCEMENT" },
  { label: "Educational", value: "EDUCATIONAL_POST" },
  { label: "Videos", value: "VIDEO_TUTORIAL" },
] as const

export function ContentFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const currentType = searchParams.get("type") ?? ""
  const currentStatus = searchParams.get("status") ?? ""
  const currentSearch = searchParams.get("search") ?? ""

  const [searchValue, setSearchValue] = React.useState(currentSearch)
  const debounceRef = React.useRef<NodeJS.Timeout | null>(null)

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString())
    // Reset page when filters change
    params.delete("page")

    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    }

    router.push(`?${params.toString()}`)
  }

  function handleSearchChange(value: string) {
    setSearchValue(value)

    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      updateParams({ search: value })
    }, 300)
  }

  // Sync searchValue with URL param when navigating
  React.useEffect(() => {
    setSearchValue(currentSearch)
  }, [currentSearch])

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full sm:max-w-sm">
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          placeholder="Search content..."
          value={searchValue}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          {TYPE_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              variant={currentType === filter.value ? "default" : "outline"}
              size="sm"
              onClick={() => updateParams({ type: filter.value })}
              className={cn(
                "text-xs",
                currentType === filter.value && "pointer-events-none"
              )}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        <Select
          value={currentStatus || "all"}
          onValueChange={(value) =>
            updateParams({ status: value === "all" ? "" : value })
          }
        >
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="PUBLISHED">Published</SelectItem>
            <SelectItem value="DRAFT">Draft</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
