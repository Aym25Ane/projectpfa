"use client"

import { FileText } from "lucide-react"

import type { SellerContentBanner, SellerContentItem } from "../_lib/types"

import { Skeleton } from "@/components/ui/skeleton"
import { ContentBanners } from "./content-banners"
import { ContentCard } from "./content-card"

interface ContentFeedProps {
  banners: SellerContentBanner[]
  items: SellerContentItem[]
  isLoading?: boolean
}

function ContentRowSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-lg px-3 py-3">
      <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-4/5" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="h-4 w-4 shrink-0 rounded" />
    </div>
  )
}

export function ContentFeed({
  banners,
  items,
  isLoading = false,
}: ContentFeedProps) {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[152px] w-full rounded-2xl sm:h-[168px]" />
        <div className="divide-y divide-border/50">
          {Array.from({ length: 5 }).map((_, i) => (
            <ContentRowSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <ContentBanners banners={banners} />
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-14 text-center">
          <FileText className="h-8 w-8 text-muted-foreground/30" />
          <p className="text-sm font-medium text-muted-foreground">
            No content available
          </p>
          <p className="max-w-xs text-xs text-muted-foreground/60">
            Check back later for announcements, educational posts, and video
            tutorials.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <ContentBanners banners={banners} />
      <div className="divide-y divide-border/50 rounded-xl border border-border/40 bg-card">
        {items.map((item) => (
          <ContentCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  )
}
