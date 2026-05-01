"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Loader2, MapPin } from "lucide-react"

import type { SearchCitiesResult } from "../_lib/actions"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { searchDeliveryCities } from "../_lib/actions"

interface CityOption {
  city: string
  cityId: number
  baseFee: number | null
}

interface CitySelectorProps {
  warehouseId: number | undefined
  value: string
  onSelect: (city: { city: string; cityId: number; baseFee: number | null }) => void
  disabled?: boolean
  placeholder?: string
  searchPlaceholder?: string
  noResultsText?: string
  loadingText?: string
  scrollForMoreText?: string
}

export function CitySelector({
  warehouseId,
  value,
  onSelect,
  disabled = false,
  placeholder = "Select city...",
  searchPlaceholder = "Search cities...",
  noResultsText = "No city found.",
  loadingText = "Loading cities...",
  scrollForMoreText,
}: CitySelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [cities, setCities] = React.useState<CityOption[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [hasMore, setHasMore] = React.useState(false)
  const [cursor, setCursor] = React.useState(0)
  const [total, setTotal] = React.useState(0)

  const listRef = React.useRef<HTMLDivElement>(null)
  const searchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  const LIMIT = 30

  // Load cities function
  const loadCities = React.useCallback(
    async (searchQuery: string, cursorPos: number, append: boolean = false) => {
      setIsLoading(true)
      try {
        const result: SearchCitiesResult = await searchDeliveryCities(
          warehouseId,
          searchQuery,
          cursorPos,
          LIMIT
        )

        if (append) {
          setCities((prev) => [...prev, ...result.cities])
        } else {
          setCities(result.cities)
        }

        setHasMore(result.hasMore)
        setTotal(result.total)
        setCursor(cursorPos + result.cities.length)
      } catch (error) {
        console.error("Failed to load cities:", error)
      } finally {
        setIsLoading(false)
      }
    },
    [warehouseId]
  )

  // Load initial cities when popover opens
  React.useEffect(() => {
    if (open && cities.length === 0) {
      loadCities("", 0, false)
    }
  }, [open, cities.length, loadCities])

  // Debounced search
  const handleSearch = React.useCallback(
    (query: string) => {
      setSearch(query)

      // Clear existing timeout
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }

      // Debounce search
      searchTimeoutRef.current = setTimeout(() => {
        setCursor(0)
        loadCities(query, 0, false)
      }, 300)
    },
    [loadCities]
  )

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [])

  // Handle scroll for infinite loading
  const handleScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const target = e.target as HTMLDivElement
      const scrolledToBottom =
        target.scrollHeight - target.scrollTop <= target.clientHeight + 50

      if (scrolledToBottom && hasMore && !isLoading) {
        loadCities(search, cursor, true)
      }
    },
    [hasMore, isLoading, search, cursor, loadCities]
  )

  // Find selected city info for display
  // Handle city selection
  const handleSelect = (cityName: string) => {
    const selected = cities.find((city) => city.city === cityName)
    if (!selected) return
    onSelect({
      city: selected.city,
      cityId: selected.cityId,
      baseFee: selected.baseFee,
    })
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          data-testid="city-selector-trigger"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-full justify-between")}
          disabled={disabled}
        >
          {value ? (
            <span className="flex items-center gap-2 truncate">
              <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{value}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={search}
            onValueChange={handleSearch}
          />
          <CommandList
            ref={listRef}
            className="max-h-[300px] overflow-y-auto"
            onScroll={handleScroll}
          >
            {isLoading && cities.length === 0 ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                <span className="ml-2 text-sm text-muted-foreground">
                  {loadingText}
                </span>
              </div>
            ) : cities.length === 0 ? (
              <CommandEmpty>{noResultsText}</CommandEmpty>
            ) : (
              <CommandGroup>
                {cities.map((city) => (
                  <CommandItem
                    data-testid={`city-option-${city.cityId}`}
                    key={city.cityId}
                    value={city.city}
                    onSelect={() => handleSelect(city.city)}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <Check
                        className={cn(
                          "h-4 w-4",
                          value === city.city ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span>{city.city}</span>
                    </div>
                  </CommandItem>
                ))}
                {isLoading && cities.length > 0 && (
                  <div className="flex items-center justify-center py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                )}
                {!isLoading && hasMore && (
                  <div className="py-2 text-center text-xs text-muted-foreground">
                    {(scrollForMoreText ?? "Scroll for more ({count} of {total})")
                      .replace("{count}", String(cities.length))
                      .replace("{total}", String(total))}
                  </div>
                )}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
