import { Suspense } from "react"
import { notFound } from "next/navigation"
import { OrderStatus } from "@prisma/client"

import type { LocaleType } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"

import {
  UnifiedOrderDetails,
  UnifiedOrderDetailsSkeleton,
} from "@/components/orders/unified-order-details"
import { getOrderById } from "../_lib/queries"

interface OrderDetailsPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

async function OrderDetailsContent({
  orderId,
  locale,
}: {
  orderId: string
  locale: LocaleType
}) {
  const order = await getOrderById(parseInt(orderId, 10))

  if (!order) {
    notFound()
  }

  const canEdit =
    order.status === OrderStatus.NOT_CONFIRMED ||
    (order.status as string) === "FORCE_CONFIRMED" ||
    order.status === OrderStatus.CONFIRMED ||
    order.status === OrderStatus.PROCESSING

  return (
    <UnifiedOrderDetails
      order={order}
      locale={locale}
      backPath={ensureLocalizedPathname(
        "/dashboards/admin/orders/new-orders",
        locale
      )}
      editPath={ensureLocalizedPathname(
        `/dashboards/admin/orders/${orderId}/edit`,
        locale
      )}
      canEdit={canEdit}
    />
  )
}

export default async function OrderDetailsPage({
  params,
}: OrderDetailsPageProps) {
  const { id, lang } = await params
  const locale = resolveLocaleParam(lang)

  return (
    <Suspense fallback={<UnifiedOrderDetailsSkeleton />}>
      <OrderDetailsContent orderId={id} locale={locale} />
    </Suspense>
  )
}
