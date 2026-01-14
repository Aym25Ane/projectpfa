import { resolveLocaleParam } from "@/lib/locale"

import { AssignedDeliveriesClient } from "./_components/assigned-deliveries-client"

export default async function AssignedDeliveriesPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)

  return <AssignedDeliveriesClient locale={locale} />
}
