"use client"

import { FileText } from "lucide-react"

import type { SellerContentItem } from "../_lib/queries"

import { ContentCard } from "./content-card"

interface ContentFeedProps {
  items: SellerContentItem[]
}

export function ContentFeed({ items }: ContentFeedProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-16 text-center">
        <FileText className="h-10 w-10 text-muted-foreground/30" />
        <p className="text-sm font-medium text-muted-foreground">
          No content available
        </p>
        <p className="text-xs text-muted-foreground/60">
          Check back later for announcements, educational posts, and video
          tutorials.
        </p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <ContentCard key={item.id} item={item} />
      ))}
    </div>
  )
}
