import { resolveLocaleParam } from "@/lib/locale"

import { getMyDeliveries } from "../_lib/actions"
import { AssignedDeliveriesClient } from "./_components/assigned-deliveries-client"

export default async function AssignedDeliveriesPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const locale = resolveLocaleParam(lang)
  const initialData = await getMyDeliveries()

  return (
    <AssignedDeliveriesClient locale={locale} initialData={initialData} />
  )
}
