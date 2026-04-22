"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"
import { GitBranch, Loader2, Search } from "lucide-react"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Icons } from "@/components/icons"
import {
  getWarehouseRoutingMappingPage,
  saveWarehouseCityRoutingPolicies,
} from "../_lib/actions"

interface WarehouseRoutingMappingSheetProps {
  warehouseId: number
  warehouseName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface MappingCityRow {
  cityId: number
  city: string
  mapped: boolean
  isVisible: boolean
  isEligible: boolean
  priority: number
  otherEligibleWarehouses: number
}

const PAGE_SIZE = 80

export function WarehouseRoutingMappingSheet({
  warehouseId,
  warehouseName,
  open,
  onOpenChange,
}: WarehouseRoutingMappingSheetProps) {
  const [rowsByCity, setRowsByCity] = useState<Map<number, MappingCityRow>>(
    new Map()
  )
  const [orderedIds, setOrderedIds] = useState<number[]>([])
  const [initialSnapshot, setInitialSnapshot] = useState<
    Map<number, MappingCityRow>
  >(new Map())
  const [selectedCityIds, setSelectedCityIds] = useState<Set<number>>(new Set())
  const [searchInput, setSearchInput] = useState("")
  const [searchTerm, setSearchTerm] = useState("")
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, startTransition] = useTransition()

  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const loadingMoreRef = useRef(false)

  const rows = useMemo(
    () =>
      orderedIds
        .map((id) => rowsByCity.get(id))
        .filter(Boolean) as MappingCityRow[],
    [orderedIds, rowsByCity]
  )

  const isDirty = useMemo(() => {
    if (rowsByCity.size !== initialSnapshot.size) return true

    for (const [cityId, row] of rowsByCity.entries()) {
      const initial = initialSnapshot.get(cityId)
      if (!initial) return true
      if (
        row.mapped !== initial.mapped ||
        row.isVisible !== initial.isVisible ||
        row.isEligible !== initial.isEligible ||
        row.priority !== initial.priority
      ) {
        return true
      }
    }

    return false
  }, [rowsByCity, initialSnapshot])

  const mappedCount = rows.filter((row) => row.mapped).length
  const overlapCount = rows.filter(
    (row) => row.mapped && row.otherEligibleWarehouses > 0
  ).length
  const selectedCount = selectedCityIds.size
  const allVisibleSelected =
    rows.length > 0 && rows.every((row) => selectedCityIds.has(row.cityId))

  function mergeRows(nextRows: MappingCityRow[], reset = false) {
    setRowsByCity((prev) => {
      const map = reset ? new Map<number, MappingCityRow>() : new Map(prev)
      for (const row of nextRows) {
        map.set(row.cityId, row)
      }
      return map
    })

    setOrderedIds((prev) => {
      const ids = reset ? [] : [...prev]
      const seen = new Set(ids)
      for (const row of nextRows) {
        if (!seen.has(row.cityId)) {
          ids.push(row.cityId)
          seen.add(row.cityId)
        }
      }
      return ids
    })

    setInitialSnapshot((prev) => {
      const map = reset ? new Map<number, MappingCityRow>() : new Map(prev)
      for (const row of nextRows) {
        if (!map.has(row.cityId)) {
          map.set(row.cityId, row)
        }
      }
      return map
    })
  }

  async function loadPage(nextPage: number, reset = false) {
    if (loadingMoreRef.current) return
    loadingMoreRef.current = true
    setIsLoading(true)

    try {
      const result = await getWarehouseRoutingMappingPage({
        warehouseId,
        page: nextPage,
        pageSize: PAGE_SIZE,
        search: searchTerm,
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      const pageRows = (result.data ?? []) as MappingCityRow[]
      mergeRows(pageRows, reset)
      if (reset) {
        setSelectedCityIds(new Set())
      }

      setPage(result.page ?? nextPage)
      setTotal(result.total ?? pageRows.length)
      setHasMore(Boolean(result.hasMore))
    } finally {
      setIsLoading(false)
      loadingMoreRef.current = false
    }
  }

  useEffect(() => {
    if (!open) return
    void loadPage(1, true)
  }, [open, warehouseId, searchTerm])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearchTerm(searchInput.trim())
    }, 250)
    return () => clearTimeout(timeout)
  }, [searchInput])

  function updateRow(
    cityId: number,
    updater: (row: MappingCityRow) => MappingCityRow
  ) {
    setRowsByCity((prev) => {
      const current = prev.get(cityId)
      if (!current) return prev
      const next = new Map(prev)
      next.set(cityId, updater(current))
      return next
    })
  }

  function toggleMapped(cityId: number, mapped: boolean) {
    updateRow(cityId, (row) => ({
      ...row,
      mapped,
      isVisible: mapped ? row.isVisible || true : false,
      isEligible: mapped ? row.isEligible || true : false,
      priority: mapped ? row.priority : 0,
    }))
  }

  function setSelectedMapped(mapped: boolean) {
    if (selectedCityIds.size === 0) return

    setRowsByCity((prev) => {
      const next = new Map(prev)
      for (const cityId of selectedCityIds) {
        const row = next.get(cityId)
        if (!row) continue
        next.set(cityId, {
          ...row,
          mapped,
          isVisible: mapped ? row.isVisible || true : false,
          isEligible: mapped ? row.isEligible || true : false,
          priority: mapped ? row.priority : 0,
        })
      }
      return next
    })
  }

  function autoSequenceSelected() {
    const selected = rows
      .filter((row) => row.mapped && selectedCityIds.has(row.cityId))
      .sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority
        return a.city.localeCompare(b.city)
      })

    if (selected.length === 0) return

    const sequence = new Map(selected.map((row, index) => [row.cityId, index]))
    setRowsByCity((prev) => {
      const next = new Map(prev)
      for (const [cityId, priority] of sequence) {
        const row = next.get(cityId)
        if (!row) continue
        next.set(cityId, { ...row, priority })
      }
      return next
    })
  }

  function toggleSelectAllVisible(checked: boolean) {
    if (checked) {
      setSelectedCityIds(new Set(rows.map((row) => row.cityId)))
      return
    }
    setSelectedCityIds(new Set())
  }

  function toggleSelectOne(cityId: number, checked: boolean) {
    setSelectedCityIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(cityId)
      else next.delete(cityId)
      return next
    })
  }

  function resetChanges() {
    setRowsByCity(new Map(initialSnapshot))
    setOrderedIds(Array.from(initialSnapshot.keys()))
    setSelectedCityIds(new Set())
  }

  function save() {
    startTransition(async () => {
      const result = await saveWarehouseCityRoutingPolicies({
        warehouseId,
        policies: rows.map((row) => ({
          cityId: row.cityId,
          mapped: row.mapped,
          isVisible: row.isVisible,
          isEligible: row.isEligible,
          priority: row.priority,
        })),
      })

      if (result.error) {
        toast.error(result.error)
        return
      }

      const snapshot = new Map<number, MappingCityRow>()
      for (const [cityId, row] of rowsByCity.entries()) {
        snapshot.set(cityId, { ...row })
      }
      setInitialSnapshot(snapshot)
      toast.success(
        `Routing policy saved (${result.data?.updated ?? 0} mapped, ${
          result.data?.removed ?? 0
        } unmapped)`
      )
      onOpenChange(false)
    })
  }

  function handleScroll(event: React.UIEvent<HTMLDivElement>) {
    const target = event.currentTarget
    if (!hasMore || isLoading || loadingMoreRef.current) return

    const threshold = 200
    const reachedBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - threshold

    if (reachedBottom) {
      void loadPage(page + 1)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-[min(1280px,88vw)] max-w-none sm:max-w-none flex-col gap-0 p-0">
        <SheetHeader className="border-b px-6 py-5 text-left">
          <SheetTitle className="flex items-center gap-2">
            <GitBranch className="h-4 w-4" />
            Routing mapping
          </SheetTitle>
          <SheetDescription>
            Configure city mapping, eligibility, and priority for{" "}
            <span className="font-medium">{warehouseName}</span>.
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-3 overflow-hidden px-6 py-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {mappedCount}/{total || rows.length} mapped
            </span>
            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
              {overlapCount} overlap
            </span>
            <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
              {selectedCount} selected
            </span>
            <div className="flex-1" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedMapped(true)}
              disabled={isSaving || selectedCount === 0}
            >
              Select mapped
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedMapped(false)}
              disabled={isSaving || selectedCount === 0}
            >
              Unmap selected
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={autoSequenceSelected}
              disabled={isSaving || selectedCount === 0}
            >
              Auto-sequence selected
            </Button>
          </div>

          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Filter cities…"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              className="h-8 pl-8 text-sm"
            />
          </div>

          <div
            ref={scrollContainerRef}
            className="min-h-0 flex-1 overflow-auto rounded-lg border"
            onScroll={handleScroll}
          >
            {isLoading && rows.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm">Loading routing cities…</span>
              </div>
            ) : rows.length === 0 ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                No cities match &ldquo;{searchInput}&rdquo;
              </div>
            ) : (
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead className="sticky top-0 z-20 bg-muted/80 backdrop-blur">
                  <tr className="border-b">
                    <th className="sticky left-0 z-30 w-[46px] min-w-[46px] bg-muted/80 px-3 py-2 text-left">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={(checked) =>
                          toggleSelectAllVisible(Boolean(checked))
                        }
                        aria-label="Select all loaded cities"
                        disabled={isSaving || rows.length === 0}
                      />
                    </th>
                    <th className="sticky left-[46px] z-30 w-[300px] min-w-[300px] bg-muted/80 px-3 py-2 text-left font-medium">
                      City
                    </th>
                    <th className="sticky left-[346px] z-30 w-[130px] min-w-[130px] bg-muted/80 px-3 py-2 text-left font-medium">
                      Mapped
                    </th>
                    <th className="sticky left-[476px] z-30 w-[150px] min-w-[150px] bg-muted/80 px-3 py-2 text-left font-medium">
                      Priority
                    </th>
                    <th className="w-[150px] min-w-[150px] px-3 py-2 text-left font-medium">
                      Eligible
                    </th>
                    <th className="w-[150px] min-w-[150px] px-3 py-2 text-left font-medium">
                      Visible
                    </th>
                    <th className="w-[160px] min-w-[160px] px-3 py-2 text-left font-medium">
                      Overlap
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const pinnedBg = row.mapped
                      ? "bg-background"
                      : "bg-muted/30"
                    const selected = selectedCityIds.has(row.cityId)
                    return (
                      <tr
                        key={row.cityId}
                        className={cn(
                          "border-b",
                          !row.mapped && "bg-muted/30",
                          selected && "ring-1 ring-inset ring-primary/20"
                        )}
                      >
                        <td
                          className={cn(
                            "sticky left-0 z-10 w-[46px] min-w-[46px] px-3 py-2 align-middle",
                            pinnedBg
                          )}
                        >
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(checked) =>
                              toggleSelectOne(row.cityId, Boolean(checked))
                            }
                            aria-label={`Select ${row.city}`}
                            disabled={isSaving}
                          />
                        </td>
                        <td
                          className={cn(
                            "sticky left-[46px] z-10 w-[300px] min-w-[300px] px-3 py-2 align-middle",
                            pinnedBg
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "h-1.5 w-1.5 shrink-0 rounded-full",
                                row.mapped
                                  ? "bg-emerald-500"
                                  : "bg-muted-foreground/25"
                              )}
                            />
                            <span className="truncate">{row.city}</span>
                          </div>
                        </td>
                        <td
                          className={cn(
                            "sticky left-[346px] z-10 w-[130px] min-w-[130px] px-3 py-2 align-middle",
                            pinnedBg
                          )}
                        >
                          <Switch
                            checked={row.mapped}
                            onCheckedChange={(checked) =>
                              toggleMapped(row.cityId, checked)
                            }
                            disabled={isSaving}
                          />
                        </td>
                        <td
                          className={cn(
                            "sticky left-[476px] z-10 w-[150px] min-w-[150px] px-3 py-2 align-middle",
                            pinnedBg
                          )}
                        >
                          <Input
                            type="number"
                            min={0}
                            step={1}
                            value={row.priority}
                            onChange={(event) =>
                              updateRow(row.cityId, (entry) => ({
                                ...entry,
                                priority: Math.max(
                                  0,
                                  Number.isFinite(Number(event.target.value))
                                    ? Number(event.target.value)
                                    : 0
                                ),
                              }))
                            }
                            disabled={isSaving || !row.mapped}
                            className="h-7 w-24"
                          />
                        </td>
                        <td className="w-[150px] min-w-[150px] px-3 py-2 align-middle">
                          <Switch
                            checked={row.isEligible}
                            onCheckedChange={(checked) =>
                              updateRow(row.cityId, (entry) => ({
                                ...entry,
                                isEligible: checked,
                              }))
                            }
                            disabled={isSaving || !row.mapped}
                          />
                        </td>
                        <td className="w-[150px] min-w-[150px] px-3 py-2 align-middle">
                          <Switch
                            checked={row.isVisible}
                            onCheckedChange={(checked) =>
                              updateRow(row.cityId, (entry) => ({
                                ...entry,
                                isVisible: checked,
                              }))
                            }
                            disabled={isSaving || !row.mapped}
                          />
                        </td>
                        <td className="w-[160px] min-w-[160px] px-3 py-2 align-middle">
                          {row.otherEligibleWarehouses > 0 ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                              +{row.otherEligibleWarehouses} overlap
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              -
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}

            {isLoading && rows.length > 0 ? (
              <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading more cities...
              </div>
            ) : null}
          </div>
        </div>

        <SheetFooter className="border-t px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={resetChanges}
            disabled={isSaving || !isDirty}
          >
            Reset
          </Button>
          <Button type="button" onClick={save} disabled={isSaving || !isDirty}>
            {isSaving ? (
              <>
                <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save routing"
            )}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
