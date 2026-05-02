"use client"

import { FileText } from "lucide-react"

import type {
  SellerContentHubDictionary,
  SellerContentItem,
} from "../_lib/types"

import { Skeleton } from "@/components/ui/skeleton"
import { ContentCard } from "./content-card"

interface ContentFeedProps {
  dictionary: SellerContentHubDictionary
  items: SellerContentItem[]
  isLoading?: boolean
  onSelect?: (item: SellerContentItem) => void
  selectedId?: string | null
}

function ContentRowSkeleton() {
  return (
    <div className="flex gap-4 rounded-xl border border-border/60 bg-card p-3">
      <Skeleton className="h-[72px] w-[96px] shrink-0 rounded-md" />
      <div className="flex flex-1 flex-col gap-2 py-1">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-4 w-3/4 rounded" />
        <Skeleton className="h-3 w-2/3 rounded" />
        <Skeleton className="mt-1 h-2.5 w-32 rounded" />
      </div>
    </div>
  )
}

export function ContentFeed({
  dictionary,
  items,
  isLoading = false,
  onSelect,
  selectedId = null,
}: ContentFeedProps) {
  const pinnedItems = items.filter((item) => item.isPinned)
  const latestItems = items.filter((item) => !item.isPinned)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <ContentRowSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/70 bg-card/40 px-6 py-16 text-center">
        <div className="relative flex size-14 items-center justify-center rounded-full bg-muted">
          <FileText className="size-6 text-muted-foreground" />
          <div className="absolute inset-0 -z-10 rounded-full bg-primary/10 blur-xl" />
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold text-foreground">
            {dictionary.feed.emptyTitle}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {dictionary.feed.emptyDescription}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {pinnedItems.length > 0 ? (
        <FeedSection
          title={dictionary.feed.pinned}
          dictionary={dictionary}
          items={pinnedItems}
          onSelect={onSelect}
          selectedId={selectedId}
        />
      ) : null}
      {latestItems.length > 0 ? (
        <FeedSection
          title={dictionary.feed.latest}
          dictionary={dictionary}
          items={latestItems}
          onSelect={onSelect}
          selectedId={selectedId}
        />
      ) : null}
    </div>
  )
}

function FeedSection({
  title,
  dictionary,
  items,
  onSelect,
  selectedId,
}: {
  title: string
  dictionary: SellerContentHubDictionary
  items: SellerContentItem[]
  onSelect?: (item: SellerContentItem) => void
  selectedId?: string | null
}) {
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {title}
        </h2>
        <div className="h-px flex-1 bg-border/70" />
      </div>

      <div className="grid grid-cols-1 gap-2">
        {items.map((item) => (
          <ContentCard
            key={item.id}
            dictionary={dictionary}
            item={item}
            onSelect={onSelect}
            selected={selectedId === item.id}
          />
        ))}
      </div>
    </section>
  )
}
