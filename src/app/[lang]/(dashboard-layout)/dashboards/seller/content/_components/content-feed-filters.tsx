"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { GraduationCap, LayoutGrid, Megaphone, Video } from "lucide-react"

import { Button } from "@/components/ui/button"

const filterOptions = [
  { value: "ALL", label: "All", icon: LayoutGrid },
  { value: "ANNOUNCEMENT", label: "Announcements", icon: Megaphone },
  { value: "EDUCATIONAL_POST", label: "Educational", icon: GraduationCap },
  { value: "VIDEO_TUTORIAL", label: "Videos", icon: Video },
]

export function ContentFeedFilters() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentType = searchParams.get("type") ?? "ALL"

  function handleFilter(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    if (value === "ALL") {
      params.delete("type")
    } else {
      params.set("type", value)
    }
    router.push(`?${params.toString()}`)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {filterOptions.map((option) => {
        const Icon = option.icon
        const isActive = currentType === option.value
        return (
          <Button
            key={option.value}
            variant={isActive ? "default" : "outline"}
            size="sm"
            className="gap-1.5"
            onClick={() => handleFilter(option.value)}
          >
            <Icon className="h-3.5 w-3.5" />
            {option.label}
          </Button>
        )
      })}
    </div>
  )
}
