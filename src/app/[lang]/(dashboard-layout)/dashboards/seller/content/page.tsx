import * as React from "react"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Shell } from "@/components/shell"
import { ContentHubClient } from "./_components"
import {
  getSellerContentBanners,
  getSellerContentById,
  getSellerContentFeed,
} from "./_lib/queries"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>
}): Promise<Metadata> {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return {
    title: dictionary.sellerDashboard.contentHub.pageTitle,
    description: dictionary.sellerDashboard.contentHub.pageDescription,
  }
}

interface SellerContentPageProps {
  params: Promise<{ lang: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function SellerContentPage({
  params,
  searchParams,
}: SellerContentPageProps) {
  const [{ lang }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ])
  const locale = resolveLocaleParam(lang)
  const type =
    typeof resolvedSearchParams.type === "string"
      ? resolvedSearchParams.type
      : undefined
  const search =
    typeof resolvedSearchParams.q === "string"
      ? resolvedSearchParams.q
      : undefined
  const contentId =
    typeof resolvedSearchParams.content === "string"
      ? resolvedSearchParams.content
      : undefined
  const unreadOnly = resolvedSearchParams.unread === "true"

  const [dictionary, banners, items, selectedContent] = await Promise.all([
    getDictionary(locale),
    getSellerContentBanners(),
    getSellerContentFeed({ type, search, unreadOnly }),
    contentId ? getSellerContentById(contentId) : Promise.resolve(null),
  ])

  return (
    <Shell className="mx-auto w-full max-w-none gap-4 py-8 sm:py-10">
      <ContentHubClient
        dictionary={dictionary.sellerDashboard.contentHub}
        banners={banners}
        items={items}
        initialSelectedContent={selectedContent}
      />
    </Shell>
  )
}
