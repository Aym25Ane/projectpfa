"use client"

import * as React from "react"
import {
  AlertTriangle,
  Check,
  ChevronsUpDown,
  Loader2,
  MapPin,
} from "lucide-react"

import type { SearchCitiesResult } from "../_lib/actions"

import { cn, formatCurrency } from "@/lib/utils"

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
  fee: number
  deliveryFeeId: number
}

interface CitySelectorProps {
  warehouseId: number | undefined
  value: string
  onSelect: (city: string) => void
  disabled?: boolean
  placeholder?: string
  searchPlaceholder?: string
  noResultsText?: string
  loadingText?: string
  noDeliveryCompanyText?: string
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
  noDeliveryCompanyText = "No delivery company assigned to this warehouse. Please contact admin.",
}: CitySelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [cities, setCities] = React.useState<CityOption[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [hasMore, setHasMore] = React.useState(false)
  const [cursor, setCursor] = React.useState(0)
  const [total, setTotal] = React.useState(0)
  const [noDeliveryCompany, setNoDeliveryCompany] = React.useState(false)

  const listRef = React.useRef<HTMLDivElement>(null)
  const searchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)
  const prevWarehouseIdRef = React.useRef<number | undefined>(undefined)

  const LIMIT = 30

  // Reset and load cities when warehouse changes
  React.useEffect(() => {
    if (warehouseId !== prevWarehouseIdRef.current) {
      prevWarehouseIdRef.current = warehouseId
      setCities([])
      setCursor(0)
      setSearch("")
      setHasMore(false)
      setTotal(0)
      setNoDeliveryCompany(false)
    }
  }, [warehouseId])

  // Load cities function
  const loadCities = React.useCallback(
    async (searchQuery: string, cursorPos: number, append: boolean = false) => {
      if (!warehouseId) return

      setIsLoading(true)
      try {
        const result: SearchCitiesResult = await searchDeliveryCities(
          warehouseId,
          searchQuery,
          cursorPos,
          LIMIT
        )

        // Check if warehouse has no delivery company
        if (result.noDeliveryCompany) {
          setNoDeliveryCompany(true)
          setCities([])
          setHasMore(false)
          setTotal(0)
          return
        }

        setNoDeliveryCompany(false)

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
    if (open && warehouseId && cities.length === 0) {
      loadCities("", 0, false)
    }
  }, [open, warehouseId, cities.length, loadCities])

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
  const selectedCity = cities.find((c) => c.city === value)

  // Handle city selection
  const handleSelect = (cityName: string) => {
    onSelect(cityName)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between",
            noDeliveryCompany && "border-destructive"
          )}
          disabled={disabled || !warehouseId}
        >
          {noDeliveryCompany ? (
            <span className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="truncate text-sm">
                No delivery company assigned
              </span>
            </span>
          ) : value ? (
            <span className="flex items-center gap-2 truncate">
              <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{value}</span>
              {selectedCity && (
                <span className="text-muted-foreground">
                  ({formatCurrency(selectedCity.fee, "MAD")})
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">
              {!warehouseId ? "Select warehouse first" : placeholder}
            </span>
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
            disabled={noDeliveryCompany}
          />
          <CommandList
            ref={listRef}
            className="max-h-[300px] overflow-y-auto"
            onScroll={handleScroll}
          >
            {noDeliveryCompany ? (
              <div className="flex flex-col items-center justify-center py-6 px-4 text-center">
                <AlertTriangle className="h-8 w-8 text-destructive mb-2" />
                <p className="text-sm font-medium text-destructive">
                  No Delivery Company
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {noDeliveryCompanyText}
                </p>
              </div>
            ) : isLoading && cities.length === 0 ? (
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
                    key={city.deliveryFeeId}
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
                    <span className="text-sm text-muted-foreground">
                      {formatCurrency(city.fee, "MAD")}
                    </span>
                  </CommandItem>
                ))}
                {isLoading && cities.length > 0 && (
                  <div className="flex items-center justify-center py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                )}
                {!isLoading && hasMore && (
                  <div className="py-2 text-center text-xs text-muted-foreground">
                    Scroll for more ({cities.length} of {total})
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
