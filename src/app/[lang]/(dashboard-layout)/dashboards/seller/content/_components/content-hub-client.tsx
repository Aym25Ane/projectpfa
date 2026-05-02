"use client"

import * as React from "react"

import type {
  SellerContentBanner,
  SellerContentHubDictionary,
  SellerContentItem,
} from "../_lib/types"

import { ContentBanners } from "./content-banners"
import { ContentDetailSheet } from "./content-detail-sheet"
import { ContentFeed } from "./content-feed"
import { ContentFeedFilters } from "./content-feed-filters"

interface ContentHubClientProps {
  dictionary: SellerContentHubDictionary
  banners: SellerContentBanner[]
  items: SellerContentItem[]
  initialSelectedContent: SellerContentItem | null
}

function updateContentQueryParam(contentId: string | null) {
  if (typeof window === "undefined") {
    return
  }

  const url = new URL(window.location.href)

  if (contentId) {
    url.searchParams.set("content", contentId)
  } else {
    url.searchParams.delete("content")
  }

  window.history.replaceState({}, "", url.toString())
}

export function ContentHubClient({
  dictionary,
  banners,
  items,
  initialSelectedContent,
}: ContentHubClientProps) {
  const [selectedContent, setSelectedContent] =
    React.useState<SellerContentItem | null>(initialSelectedContent)
  const [open, setOpen] = React.useState(Boolean(initialSelectedContent))

  React.useEffect(() => {
    setSelectedContent(initialSelectedContent)
    setOpen(Boolean(initialSelectedContent))
  }, [initialSelectedContent])

  const handleSelect = React.useCallback((item: SellerContentItem) => {
    setSelectedContent(item)
    setOpen(true)
    updateContentQueryParam(item.id)
  }, [])

  const handleOpenChange = React.useCallback((nextOpen: boolean) => {
    setOpen(nextOpen)

    if (!nextOpen) {
      setSelectedContent(null)
      updateContentQueryParam(null)
    }
  }, [])

  return (
    <>
      <div className="space-y-5 sm:space-y-6">
        <ContentBanners banners={banners} dictionary={dictionary.banner} />
        <div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
          <ContentFeedFilters dictionary={dictionary.filters} />
          <ContentFeed
            dictionary={dictionary}
            items={items}
            onSelect={handleSelect}
            selectedId={selectedContent?.id ?? null}
          />
        </div>
      </div>

      <ContentDetailSheet
        dictionary={dictionary}
        content={selectedContent}
        open={open}
        onOpenChange={handleOpenChange}
      />
    </>
  )
}
