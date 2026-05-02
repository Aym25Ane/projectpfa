import { notFound } from "next/navigation"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { ContentDetailView } from "../_components"
import { getSellerContentById } from "../_lib/queries"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>
}): Promise<Metadata> {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return {
    title: dictionary.sellerDashboard.contentHub.detail.title,
    description: dictionary.sellerDashboard.contentHub.pageDescription,
  }
}

interface SellerContentDetailPageProps {
  params: Promise<{ lang: string; id: string }>
}

export default async function SellerContentDetailPage({
  params,
}: SellerContentDetailPageProps) {
  const { lang, id } = await params
  const locale = resolveLocaleParam(lang)

  const [dictionary, content] = await Promise.all([
    getDictionary(locale),
    getSellerContentById(id),
  ])

  if (!content) {
    notFound()
  }

  return (
    <ContentDetailView
      dictionary={dictionary.sellerDashboard.contentHub}
      content={content}
    />
  )
}
