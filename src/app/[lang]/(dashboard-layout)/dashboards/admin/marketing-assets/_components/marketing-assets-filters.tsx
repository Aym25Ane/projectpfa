"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface MarketingAssetsFiltersProps {
  dictionary: any
}

export function MarketingAssetsFilters({
  dictionary,
}: MarketingAssetsFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [searchValue, setSearchValue] = React.useState(
    searchParams.get("search") ?? ""
  )

  const debounceRef = React.useRef<NodeJS.Timeout | null>(null)

  function updateParams(next: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("page")

    for (const [key, value] of Object.entries(next)) {
      if (value) {
        params.set(key, value)
      } else {
        params.delete(key)
      }
    }

    router.push(`?${params.toString()}`)
  }

  function onSearchChange(nextValue: string) {
    setSearchValue(nextValue)

    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      updateParams({ search: nextValue })
    }, 300)
  }

  React.useEffect(() => {
    setSearchValue(searchParams.get("search") ?? "")
  }, [searchParams])

  const activeType = searchParams.get("type") ?? "ALL"
  const activeIsActive = searchParams.get("isActive") ?? "ALL"
  const activeView = searchParams.get("view") ?? "grid"

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="relative w-full lg:max-w-sm">
        <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder={dictionary.filters?.searchPlaceholder || "Search..."}
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          className="ps-9"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={activeType}
          onValueChange={(value) =>
            updateParams({ type: value === "ALL" ? "" : value })
          }
        >
          <SelectTrigger className="w-[120px]">
            <SelectValue
              placeholder={dictionary.filters?.typePlaceholder || "Type"}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">
              {dictionary.filters?.allTypes || "All Types"}
            </SelectItem>
            <SelectItem value="IMAGE">
              {dictionary.filters?.typeImage || "Image"}
            </SelectItem>
            <SelectItem value="VIDEO">
              {dictionary.filters?.typeVideo || "Video"}
            </SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={activeIsActive}
          onValueChange={(value) =>
            updateParams({ isActive: value === "ALL" ? "" : value })
          }
        >
          <SelectTrigger className="w-[120px]">
            <SelectValue
              placeholder={dictionary.filters?.statusPlaceholder || "Status"}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">
              {dictionary.filters?.allStatuses || "All Statuses"}
            </SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Inactive</SelectItem>
          </SelectContent>
        </Select>

        <div className="inline-flex rounded-lg border bg-background p-1">
          <Button
            type="button"
            variant={activeView === "grid" ? "secondary" : "ghost"}
            size="sm"
            className="h-7"
            onClick={() => updateParams({ view: "grid" })}
          >
            {dictionary.views?.grid || "Grid"}
          </Button>
          <Button
            type="button"
            variant={activeView === "table" ? "secondary" : "ghost"}
            size="sm"
            className="h-7"
            onClick={() => updateParams({ view: "table" })}
          >
            {dictionary.views?.table || "Table"}
          </Button>
        </div>
      </div>
    </div>
  )
}
