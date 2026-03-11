"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Calendar } from "lucide-react"

import type { DateRangePreset } from "../types"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface DateRangeSelectorProps {
  value?: DateRangePreset
  dictionary: {
    label: string
    presets: Record<DateRangePreset, string>
  }
}

const presetOptions: DateRangePreset[] = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "last_3_months",
  "last_6_months",
  "all_time",
]

export function DateRangeSelector({
  value = "this_month",
  dictionary,
}: DateRangeSelectorProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleChange = (newValue: DateRangePreset) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("period", newValue)
    router.push(`?${params.toString()}`, { scroll: false })
  }

  return (
    <Select value={value} onValueChange={handleChange}>
      <SelectTrigger className="w-[140px] sm:w-[160px] h-9 text-xs sm:text-sm bg-background border-border/50">
        <Calendar className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
        <SelectValue placeholder={dictionary.label} />
      </SelectTrigger>
      <SelectContent>
        {presetOptions.map((preset) => (
          <SelectItem key={preset} value={preset} className="text-sm">
            {dictionary.presets[preset]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
