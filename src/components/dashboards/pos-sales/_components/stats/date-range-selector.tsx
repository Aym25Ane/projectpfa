"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { DateRange } from "react-day-picker"
import type { DateRangePreset } from "../../_lib/types"

import { DateRangePicker } from "@/components/ui/date-range-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const presets: DateRangePreset[] = [
  "today",
  "yesterday",
  "last7days",
  "last30days",
  "currentMonth",
  "lastMonth",
  "last2Months",
  "last3Months",
  "custom",
]

interface DateRangeSelectorProps {
  value: DateRangePreset
  from?: Date
  to?: Date
  labels: Record<DateRangePreset, string>
  selectPeriodPlaceholder: string
  selectCustomDateRangePlaceholder: string
  ariaLabel: string
}

export function DateRangeSelector({
  value,
  from,
  to,
  labels,
  selectPeriodPlaceholder,
  selectCustomDateRangePlaceholder,
  ariaLabel,
}: DateRangeSelectorProps) {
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
    <div
      className="grid w-full max-w-full gap-2 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-center"
      aria-label={ariaLabel}
    >
      <Select
        value={value}
        onValueChange={(preset) =>
          handlePresetSelect(preset as DateRangePreset)
        }
      >
        <SelectTrigger className="w-full lg:w-[220px]">
          <SelectValue placeholder={selectPeriodPlaceholder} />
        </SelectTrigger>
        <SelectContent>
          {presets.map((preset) => (
            <SelectItem key={preset} value={preset}>
              {labels[preset]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <DateRangePicker
        value={selectedRange}
        onValueChange={handleCustomRangeChange}
        placeholder={selectCustomDateRangePlaceholder}
        numberOfMonths={2}
        className="rounded-md border"
        buttonClassName="w-full"
      />
    </div>
  )
}
