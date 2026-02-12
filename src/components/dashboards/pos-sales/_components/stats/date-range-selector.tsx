"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { DateRangePreset } from "../../_lib/types"
import type { DateRange } from "react-day-picker"

import { DateRangePicker } from "@/components/ui/date-range-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const presets: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7days", label: "Last 7 Days" },
  { value: "last30days", label: "Last 30 Days" },
  { value: "currentMonth", label: "Current Month" },
  { value: "lastMonth", label: "Last Month" },
  { value: "last2Months", label: "Last 2 Months" },
  { value: "last3Months", label: "Last 3 Months" },
  { value: "custom", label: "Custom Range" },
]

interface DateRangeSelectorProps {
  value: DateRangePreset
  from?: Date
  to?: Date
}

export function DateRangeSelector({ value, from, to }: DateRangeSelectorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const toUTCTimestamp = (date: Date): string =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()).toString()

  const handlePresetSelect = (preset: DateRangePreset) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("period", preset)

    if (preset !== "custom") {
      params.delete("from")
      params.delete("to")
    }

    router.push(`${pathname}?${params.toString()}`)
  }

  const handleCustomRangeChange = (range?: DateRange) => {
    const params = new URLSearchParams(searchParams.toString())

    if (!range?.from && !range?.to) {
      params.delete("from")
      params.delete("to")
      if (value === "custom") {
        params.set("period", "today")
      }
      router.push(`${pathname}?${params.toString()}`)
      return
    }

    const fromDate = range?.from ?? range?.to
    const toDate = range?.to ?? range?.from

    if (!fromDate || !toDate) {
      return
    }

    params.set("period", "custom")
    params.set("from", toUTCTimestamp(fromDate))
    params.set("to", toUTCTimestamp(toDate))
    router.push(`${pathname}?${params.toString()}`)
  }

  const selectedRange: DateRange | undefined =
    from || to
      ? {
          from,
          to,
        }
      : undefined

  return (
    <div className="grid w-full max-w-full gap-2 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-center" aria-label="Date range selector">
      <Select value={value} onValueChange={(preset) => handlePresetSelect(preset as DateRangePreset)}>
        <SelectTrigger className="w-full lg:w-[220px]">
          <SelectValue placeholder="Select period" />
        </SelectTrigger>
        <SelectContent>
          {presets.map((preset) => (
            <SelectItem key={preset.value} value={preset.value}>
              {preset.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <DateRangePicker
        value={selectedRange}
        onValueChange={handleCustomRangeChange}
        placeholder="Select custom date range"
        numberOfMonths={2}
        className="rounded-md border"
        buttonClassName="w-full"
      />
    </div>
  )
}
