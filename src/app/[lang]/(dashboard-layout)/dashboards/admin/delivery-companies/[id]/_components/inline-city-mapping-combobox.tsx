"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Check, ChevronsUpDown, Loader2, MapPin } from "lucide-react"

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
import { updateCompanyCityMapping } from "../_lib/actions"
import { searchCitiesForCompanyMapping } from "../_lib/queries"

interface InlineCityMappingComboboxProps {
  companyId: number
  mappingId: number
  currentCityId: number | null
  currentCityName: string
  currentNormalizedName: string
}

const PAGE_SIZE = 40

export function InlineCityMappingCombobox({
  companyId,
  mappingId,
  currentCityId,
  currentCityName,
  currentNormalizedName,
}: InlineCityMappingComboboxProps) {
  const router = useRouter()

  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [cities, setCities] = React.useState<
    Array<{ id: number; name: string; normalizedName: string }>
  >([])
  const [offset, setOffset] = React.useState(0)
  const [hasMore, setHasMore] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()

  const searchTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  const loadCities = React.useCallback(
    async (searchQuery: string, nextOffset: number, append: boolean) => {
      setIsLoading(true)
      try {
        const result = await searchCitiesForCompanyMapping(
          searchQuery,
          nextOffset,
          PAGE_SIZE
        )

        setCities((prev) =>
          append ? [...prev, ...result.cities] : result.cities
        )
        setOffset(nextOffset + result.cities.length)
        setHasMore(result.hasMore)
      } catch (error) {
        console.error("Failed to load canonical cities:", error)
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  React.useEffect(() => {
    if (!open) return

    void loadCities("", 0, false)
  }, [open, loadCities])

  React.useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [])

  const handleScroll = React.useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const target = event.currentTarget
      const nearBottom =
        target.scrollHeight - target.scrollTop <= target.clientHeight + 40

      if (nearBottom && hasMore && !isLoading) {
        void loadCities(search, offset, true)
      }
    },
    [hasMore, isLoading, loadCities, offset, search]
  )

  const handleSelect = React.useCallback(
    (nextCityId: number) => {
      if (currentCityId !== null && nextCityId === currentCityId) {
        setOpen(false)
        return
      }

      startTransition(async () => {
        const result = await updateCompanyCityMapping({
          companyId,
          mappingId,
          cityId: nextCityId,
        })

        if (!result.success) {
          toast.error(result.error || "Failed to remap city")
          return
        }

        toast.success("City mapping updated")
        setOpen(false)
        router.refresh()
      })
    },
    [companyId, mappingId, currentCityId, router]
  )

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (nextOpen) {
          setOffset(0)
          setHasMore(false)
          setCities([])
          setSearch("")
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-auto w-full justify-between px-2 py-1.5"
          disabled={isPending}
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 text-left">
              <span className="block truncate font-medium">
                {currentCityName}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {currentNormalizedName}
              </span>
            </span>
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[420px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search canonical city..."
            value={search}
            onValueChange={(value) => {
              if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current)
              }
              setSearch(value)

              searchTimeoutRef.current = setTimeout(() => {
                void loadCities(value, 0, false)
              }, 250)
            }}
          />
          <CommandList
            className="max-h-[280px] overflow-y-auto"
            onScroll={handleScroll}
          >
            {isLoading && cities.length === 0 ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : cities.length === 0 ? (
              <CommandEmpty>No canonical city found.</CommandEmpty>
            ) : (
              <CommandGroup>
                {cities.map((city) => (
                  <CommandItem
                    key={city.id}
                    value={`${city.name}-${city.id}`}
                    onSelect={() => handleSelect(city.id)}
                    disabled={isPending}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        currentCityId !== null && city.id === currentCityId
                          ? "opacity-100"
                          : "opacity-0"
                      )}
                    />
                    <span>{city.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {city.normalizedName}
                    </span>
                  </CommandItem>
                ))}
                {isLoading && cities.length > 0 ? (
                  <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Loading more
                  </div>
                ) : null}
                {hasMore ? (
                  <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
                    Scroll for more
                  </div>
                ) : null}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
