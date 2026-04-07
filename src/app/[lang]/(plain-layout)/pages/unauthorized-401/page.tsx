import { resolveLocaleParam } from "@/lib/locale"

import { Unauthorized401 } from "@/components/pages/unauthorized-401"

export default async function Unauthorized401Page({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  return <Unauthorized401 locale={locale} />
}
