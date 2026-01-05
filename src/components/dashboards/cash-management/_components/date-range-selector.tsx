"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Calendar } from "lucide-react"

import type { DateRangePreset } from "../_lib/types"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"

interface DateRangeSelectorDictionary {
  today: string
  yesterday: string
  last7days: string
  last30days: string
  thisMonth: string
  lastMonth?: string
  allTime: string
}

const defaultDictionary: DateRangeSelectorDictionary = {
  today: "Today",
  yesterday: "Yesterday",
  last7days: "7 Days",
  last30days: "30 Days",
  thisMonth: "This Month",
  lastMonth: "Last Month",
  allTime: "All Time",
}

const presetKeys: DateRangePreset[] = [
  "today",
  "yesterday",
  "last7days",
  "last30days",
  "thisMonth",
  "allTime",
]

interface DateRangeSelectorProps {
  value: DateRangePreset
  className?: string
  dictionary?: DateRangeSelectorDictionary
}

export function DateRangeSelector({
  value,
  className,
  dictionary = defaultDictionary,
}: DateRangeSelectorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleSelect = (preset: DateRangePreset) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("period", preset)
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Calendar className="h-4 w-4 text-muted-foreground" />
      {presetKeys.map((preset) => (
        <Button
          key={preset}
          variant={value === preset ? "default" : "outline"}
          size="sm"
          onClick={() => handleSelect(preset)}
          className={cn(
            "text-xs h-8",
            value === preset && "pointer-events-none"
          )}
        >
          {dictionary[preset] || preset}
        </Button>
      ))}
    </div>
  )
}
