import { resolveLocaleParam } from "@/lib/locale"

import { getAvailableOrders } from "../_lib/actions"
import { OrdersTabsClient } from "./_components/orders-tabs-client"

export default async function DeliveryOrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const initialData = await getAvailableOrders()

  return <OrdersTabsClient locale={locale} initialData={initialData} />
}
