import { resolveLocaleParam } from "@/lib/locale"

import { AvailableOrdersClient } from "./_components/available-orders-client"

export default async function AvailableOrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  return <AvailableOrdersClient locale={locale} />
}
