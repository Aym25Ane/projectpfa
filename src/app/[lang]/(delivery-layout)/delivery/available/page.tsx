import { resolveLocaleParam } from "@/lib/locale"

import { getAvailableOrders } from "../_lib/actions"
import { AvailableOrdersClient } from "./_components/available-orders-client"

export default async function AvailableOrdersPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const initialData = await getAvailableOrders()

  return <AvailableOrdersClient locale={locale} initialData={initialData} />
}
