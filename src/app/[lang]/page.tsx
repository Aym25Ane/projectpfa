import { auth } from "@/auth"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import LandingPageClient from "./_components/landing-page-client"

interface LandingPageProps {
  params: Promise<{ lang: string }>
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
