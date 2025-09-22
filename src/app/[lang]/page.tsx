import type { LocaleType } from "@/types"

import { auth } from "@/auth"
import { getDictionary } from "@/lib/get-dictionary"
import { LandingPageClient } from "./_components/landing-page-client"

interface LandingPageProps {
  params: Promise<{ lang: LocaleType }>
}

export default async function LandingPage(props: LandingPageProps) {
  const params = await props.params
  const dictionary = await getDictionary(params.lang)
  const session = await auth()

  return <LandingPageClient dictionary={dictionary} locale={params.lang} session={session} />
}
