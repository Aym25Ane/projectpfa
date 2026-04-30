import type { Metadata } from "next"

import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"

interface PurchasesLayoutProps {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}

export async function generateMetadata({
  params,
}: Pick<PurchasesLayoutProps, "params">): Promise<Metadata> {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)

  return dictionary.adminDashboard.purchases.metadata
}

export default function PurchasesLayout({
  children,
}: PurchasesLayoutProps) {
  return <>{children}</>
}
