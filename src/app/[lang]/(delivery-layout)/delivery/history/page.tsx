import { resolveLocaleParam } from "@/lib/locale"

import { HistoryClient } from "./_components/history-client"

export default async function HistoryPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  return <HistoryClient locale={locale} />
}
