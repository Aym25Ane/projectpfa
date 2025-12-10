"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import type { DateRangePreset } from "../../_lib/types"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"

const presets: { value: DateRangePreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last7days", label: "Last 7 Days" },
  { value: "last30days", label: "Last 30 Days" },
]

interface DateRangeSelectorProps {
  value: DateRangePreset
}

export function DateRangeSelector({ value }: DateRangeSelectorProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleSelect = (preset: DateRangePreset) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("period", preset)
    router.push(`${pathname}?${params.toString()}`)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {presets.map((preset) => (
        <Button
          key={preset.value}
          variant={value === preset.value ? "default" : "outline"}
          size="sm"
          onClick={() => handleSelect(preset.value)}
          className={cn(
            "text-xs",
            value === preset.value && "pointer-events-none"
          )}
        >
          {preset.label}
        </Button>
      ))}
    </div>
  )
}
