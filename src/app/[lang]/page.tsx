import type { LocaleType } from "@/types"

import { getDictionary } from "@/lib/get-dictionary"
import { LandingPageClient } from "./_components/landing-page-client"

interface LandingPageProps {
  params: Promise<{ lang: LocaleType }>
}

export default async function LandingPage(props: LandingPageProps) {
  const params = await props.params
  const dictionary = await getDictionary(params.lang)

  return <LandingPageClient dictionary={dictionary} />
}
