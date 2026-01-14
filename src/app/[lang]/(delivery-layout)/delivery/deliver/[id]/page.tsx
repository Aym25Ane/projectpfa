import { resolveLocaleParam } from "@/lib/locale"

import { DeliveryDetailClient } from "./_components/delivery-detail-client"

export default async function DeliveryDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>
}) {
  const { lang, id } = await params
  const locale = resolveLocaleParam(lang)

  return <DeliveryDetailClient locale={locale} deliveryId={id} />
}
