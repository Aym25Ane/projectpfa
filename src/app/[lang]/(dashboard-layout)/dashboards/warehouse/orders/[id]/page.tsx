import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { getOrderById } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"

import {
  UnifiedOrderDetails,
  UnifiedOrderDetailsSkeleton,
} from "@/components/orders/unified-order-details"

interface WarehouseOrderDetailsPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

async function WarehouseOrderDetailsContent({
  orderId,
  locale,
}: {
  orderId: string
  locale: LocaleType
}) {
  const session = await auth()
  if (!session?.user?.id) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    select: {
      id: true,
    },
  })

  if (!warehouse) {
    redirect(
      ensureLocalizedPathname("/dashboards/warehouse/no-warehouse", locale)
    )
  }

  const order = await getOrderById(parseInt(orderId, 10))
  if (!order) {
    notFound()
  }

  if (order.fulfillmentWarehouse.id !== warehouse.id) {
    notFound()
  }

  const canEdit =
    order.status === "NOT_CONFIRMED" ||
    order.status === "CONFIRMED" ||
    order.status === "PROCESSING"

  return (
    <UnifiedOrderDetails
      order={order}
      locale={locale}
      backPath={ensureLocalizedPathname(
        "/dashboards/warehouse/orders/new-orders",
        locale
      )}
      editPath={ensureLocalizedPathname(
        `/dashboards/warehouse/orders/${orderId}/edit`,
        locale
      )}
      canEdit={canEdit}
    />
  )
}

export default async function WarehouseOrderDetailsPage({
  params,
}: WarehouseOrderDetailsPageProps) {
  const { id, lang } = await params
  const locale = resolveLocaleParam(lang)

  return (
    <Suspense fallback={<UnifiedOrderDetailsSkeleton />}>
      <WarehouseOrderDetailsContent orderId={id} locale={locale} />
    </Suspense>
  )
}
