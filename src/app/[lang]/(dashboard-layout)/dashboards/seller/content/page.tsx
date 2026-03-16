import * as React from "react"

import type { Metadata } from "next"

import { Shell } from "@/components/shell"
import { ContentFeed, ContentFeedFilters } from "./_components"
import { getSellerContentFeed } from "./_lib/queries"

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

  const items = await getSellerContentFeed({ type })

  return (
    <Shell className="gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Content Hub</h1>
        <p className="text-muted-foreground">
          Announcements, educational posts, and video tutorials.
        </p>
      </div>

      <ContentFeedFilters />

      <ContentFeed items={items} />
    </Shell>
  )
}
