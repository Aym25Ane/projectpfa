"use client"

import { useState } from "react"
import { CalendarDays, ChevronDown } from "lucide-react"
import { addDays, format, subDays, subMonths } from "date-fns"

import type { DateRange } from "react-day-picker"
import type { DateRangePreset } from "../types"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

interface DateRangeFilterProps {
  className?: string
}

const presets: { label: string; value: DateRangePreset; getRange: () => DateRange }[] = [
  {
    label: "Last 7 days",
    value: "7d",
    getRange: () => ({
      from: subDays(new Date(), 7),
      to: new Date(),
    }),
  },
  {
    label: "Last 30 days",
    value: "30d",
    getRange: () => ({
      from: subDays(new Date(), 30),
      to: new Date(),
    }),
  },
  {
    label: "Last 90 days",
    value: "90d",
    getRange: () => ({
      from: subDays(new Date(), 90),
      to: new Date(),
    }),
  },
  {
    label: "Last 12 months",
    value: "12m",
    getRange: () => ({
      from: subMonths(new Date(), 12),
      to: new Date(),
    }),
  },
]

export function DateRangeFilter({ className }: DateRangeFilterProps) {
  const [selectedPreset, setSelectedPreset] = useState<DateRangePreset>("30d")
  const [dateRange, setDateRange] = useState<DateRange | undefined>(() =>
    presets.find((p) => p.value === "30d")?.getRange()
  )
  const [isCustom, setIsCustom] = useState(false)

  const handlePresetSelect = (preset: (typeof presets)[0]) => {
    setSelectedPreset(preset.value)
    setDateRange(preset.getRange())
    setIsCustom(false)
  }

  const handleCustomRangeSelect = (range: DateRange | undefined) => {
    setDateRange(range)
    if (range?.from && range?.to) {
      setSelectedPreset("custom")
      setIsCustom(true)
    }
  }

  const currentPreset = presets.find((p) => p.value === selectedPreset)
  const displayLabel = isCustom
    ? dateRange?.from && dateRange?.to
      ? `${format(dateRange.from, "MMM d")} - ${format(dateRange.to, "MMM d, yyyy")}`
      : "Custom range"
    : currentPreset?.label || "Select range"

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="gap-2">
            <CalendarDays className="size-4" />
            <span>{displayLabel}</span>
            <ChevronDown className="size-4 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {presets.map((preset) => (
            <DropdownMenuItem
              key={preset.value}
              onClick={() => handlePresetSelect(preset)}
              className={cn(
                selectedPreset === preset.value && !isCustom && "bg-accent"
              )}
            >
              {preset.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <Popover>
            <PopoverTrigger asChild>
              <DropdownMenuItem
                onSelect={(e) => e.preventDefault()}
                className={cn(isCustom && "bg-accent")}
              >
                Custom range...
              </DropdownMenuItem>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end" side="left">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={dateRange?.from}
                selected={dateRange}
                onSelect={handleCustomRangeSelect}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
