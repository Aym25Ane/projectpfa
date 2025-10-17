import type { ReactNode } from "react"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

import { Layout } from "./_components/layout"

export default async function LandingLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  const dictionary = await getDictionary(locale)

  return <Layout dictionary={dictionary}>{children}</Layout>
}
