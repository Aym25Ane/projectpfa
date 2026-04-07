import { auth } from "@/auth"

import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { createCanonicalMetadata } from "@/lib/seo"

import LandingPageClient from "./_components/landing-page-client"

interface LandingPageProps {
  params: Promise<{ lang: string }>
}

export async function generateMetadata({
  params,
}: LandingPageProps): Promise<Metadata> {
  const { lang } = await params

  return createCanonicalMetadata({
    locale: resolveLocaleParam(lang),
    pathname: "/",
    title: "Maroc Affiliate - Multi-warehouse Affiliate Platform",
    description:
      "Compare offers, optimize shipping, and scale affiliate sales with Morocco-focused multi-warehouse fulfillment.",
  })
}

export default async function LandingPage({ params }: LandingPageProps) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const session = await auth()

  return (
    <LandingPageClient
      dictionary={dictionary}
      locale={locale}
      session={session}
    />
  )
}
