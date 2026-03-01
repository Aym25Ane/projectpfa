"use client"

import { useEffect, useState, useTransition } from "react"
import { toast } from "sonner"
import { Eye, EyeOff, Loader2, MapPin, Search } from "lucide-react"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  bulkSetWarehouseCityVisibility,
  getWarehouseCityVisibility,
  toggleWarehouseCityVisibility,
} from "../_lib/actions"

interface CityRow {
  deliveryFeeId: number
  city: string
  fee: number
  localFee: number | null
  deliveryType: string
  isVisible: boolean
}

interface WarehouseCityVisibilityProps {
  warehouseId: number
}

export function WarehouseCityVisibility({
  warehouseId,
}: WarehouseCityVisibilityProps) {
  const [cities, setCities] = useState<CityRow[]>([])
  const [companyName, setCompanyName] = useState<string | null>(null)
  const [isInternalCompany, setIsInternalCompany] = useState(false)
  const [search, setSearch] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setIsLoading(true)
    getWarehouseCityVisibility(warehouseId)
      .then((result) => {
        if (!result.error) {
          setCities(result.data)
          setCompanyName(result.companyName)
          setIsInternalCompany(result.isInternalCompany ?? false)
        } else {
          toast.error(result.error)
        }
      })
      .finally(() => setIsLoading(false))
  }, [warehouseId])

  const filtered = cities.filter((c) =>
    c.city.toLowerCase().includes(search.toLowerCase())
  )

  const visibleCount = cities.filter((c) => c.isVisible).length
  const hiddenCount = cities.length - visibleCount
  const allVisible = hiddenCount === 0
  const noneVisible = visibleCount === 0

  function handleToggle(deliveryFeeId: number, newVisible: boolean) {
    setCities((prev) =>
      prev.map((c) =>
        c.deliveryFeeId === deliveryFeeId ? { ...c, isVisible: newVisible } : c
      )
    )
    startTransition(async () => {
      const result = await toggleWarehouseCityVisibility({
        warehouseId,
        deliveryFeeId,
        isVisible: newVisible,
      })
      if (result.error) {
        toast.error(result.error)
        // Rollback
        setCities((prev) =>
          prev.map((c) =>
            c.deliveryFeeId === deliveryFeeId
              ? { ...c, isVisible: !newVisible }
              : c
          )
        )
      }
    })
  }

  function handleBulk(isVisible: boolean) {
    const snapshot = cities.map((c) => ({ ...c }))
    setCities((prev) => prev.map((c) => ({ ...c, isVisible })))
    startTransition(async () => {
      const result = await bulkSetWarehouseCityVisibility({
        warehouseId,
        isVisible,
      })
      if (result.error) {
        toast.error(result.error)
        setCities(snapshot)
      } else {
        toast.success(isVisible ? "All cities shown" : "All cities hidden")
      }
    })
  }

  // ── Loading ──
  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span className="text-sm">Loading cities…</span>
      </div>
    )
  }

  // ── No company assigned ──
  if (!companyName) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
        <MapPin className="h-8 w-8 text-muted-foreground/30" />
        <p className="text-sm font-medium text-muted-foreground">
          No delivery integration assigned
        </p>
        <p className="text-xs text-muted-foreground/60">
          Assign an integration above to configure city visibility.
        </p>
      </div>
    )
  }

  // ── No cities ──
  if (cities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
        <MapPin className="h-8 w-8 text-muted-foreground/30" />
        <p className="text-sm font-medium text-muted-foreground">
          {companyName} has no cities configured yet.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* ── Stats + bulk actions (horizontal scroll on narrow widths) ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {/* Company pill */}
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
            isInternalCompany
              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
              : "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              isInternalCompany ? "bg-emerald-500" : "bg-blue-500"
            )}
          />
          {companyName}
        </span>

        {/* Counts */}
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
          {visibleCount}/{cities.length} visible
        </span>
        {hiddenCount > 0 && (
          <span className="shrink-0 rounded-full bg-orange-100 px-2.5 py-1 text-xs font-medium tabular-nums text-orange-600 dark:bg-orange-950/40 dark:text-orange-400">
            {hiddenCount} hidden
          </span>
        )}

        <div className="flex-1" />

        {/* Bulk actions */}
        <Button
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
          onClick={() => handleBulk(true)}
          disabled={isPending || allVisible}
        >
          <Eye className="h-3 w-3" />
          Show all
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 gap-1.5 px-2.5 text-xs text-destructive hover:text-destructive"
          onClick={() => handleBulk(false)}
          disabled={isPending || noneVisible}
        >
          <EyeOff className="h-3 w-3" />
          Hide all
        </Button>
      </div>

      {/* ── Search ── */}
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Filter cities…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 pl-8 text-sm"
        />
      </div>

      {/* ── City list ── */}
      <div className="max-h-[360px] overflow-y-auto overflow-x-hidden rounded-lg border">
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
            No cities match &ldquo;{search}&rdquo;
          </div>
        ) : (
          <ul className="divide-y">
            {filtered.map((city) => (
              <li
                key={city.deliveryFeeId}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 transition-colors",
                  !city.isVisible && "bg-muted/30"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full transition-colors",
                    city.isVisible ? "bg-emerald-500" : "bg-muted-foreground/25"
                  )}
                />
                <span
                  className={cn(
                    "flex-1 truncate text-sm transition-colors",
                    city.isVisible
                      ? "text-foreground"
                      : "text-muted-foreground/50"
                  )}
                >
                  {city.city}
                </span>
                <span className="shrink-0 tabular-nums text-xs text-muted-foreground/60">
                  {city.fee.toFixed(0)} MAD
                </span>
                <Switch
                  checked={city.isVisible}
                  onCheckedChange={(v) => handleToggle(city.deliveryFeeId, v)}
                  disabled={isPending}
                  className="shrink-0"
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="shrink-0 text-[11px] text-muted-foreground/60">
        Hidden cities won&apos;t appear in the order city selector for this
        warehouse.
      </p>
    </div>
  )
}
