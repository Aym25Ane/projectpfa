import * as React from "react"

import type { Metadata } from "next"

import { Shell } from "@/components/shell"
import { ContentFeed, ContentFeedFilters } from "./_components"
import { getSellerContentBanners, getSellerContentFeed } from "./_lib/queries"

export const metadata: Metadata = {
  title: "Content Hub",
  description:
    "Announcements, educational posts, and video tutorials from the platform.",
}

interface SellerContentPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SellerContentPage({
  searchParams,
}: SellerContentPageProps) {
  const resolvedSearchParams = await searchParams
  const type =
    typeof resolvedSearchParams.type === "string"
      ? resolvedSearchParams.type
      : undefined
  const search =
    typeof resolvedSearchParams.q === "string"
      ? resolvedSearchParams.q
      : undefined
  const unreadOnly = resolvedSearchParams.unread === "true"

  const [banners, items] = await Promise.all([
    getSellerContentBanners(),
    getSellerContentFeed({ type, search, unreadOnly }),
  ])

  return (
    <Shell className="mx-auto w-full max-w-4xl gap-4 p-2 sm:gap-5 sm:p-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Content Hub</h1>
        <p className="text-xs text-muted-foreground">
          Announcements, tutorials, and updates from the platform.
        </p>
      </div>

      <ContentFeedFilters />

      <ContentFeed banners={banners} items={items} />
    </Shell>
  )
}
