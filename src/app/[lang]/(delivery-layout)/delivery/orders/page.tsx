import { resolveLocaleParam } from "@/lib/locale"

import { OrdersTabsClient } from "./_components/orders-tabs-client"

export default async function DeliveryOrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  return <OrdersTabsClient locale={locale} />
}
