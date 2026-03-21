import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { getOrderById } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { auth } from "@/auth"

import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"

import {
  UnifiedOrderDetails,
  UnifiedOrderDetailsSkeleton,
} from "@/components/orders/unified-order-details"

type SellerOrderDetailsDictionary =
  SellerDashboardDictionary["orders"]["details"]

interface OrderDetailsPageProps {
  params: Promise<{
    id: string
    lang: LocaleType
  }>
}

async function OrderDetailsContent({
  orderId,
  locale,
  dictionary,
}: {
  orderId: string
  locale: LocaleType
  dictionary?: SellerOrderDetailsDictionary
}) {
  const session = await auth()
  const localizedSignInPath = ensureLocalizedPathname("/sign-in", locale)

  if (!session?.user?.id) {
    redirect(localizedSignInPath)
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)
  const order = await getOrderById(parseInt(orderId, 10))

  if (!order) {
    notFound()
  }

  if (order.sellerId !== effectiveSellerId) {
    redirect(ensureLocalizedPathname("/dashboards/seller/orders", locale))
  }

  const canEdit =
    order.status === "NOT_CONFIRMED" ||
    order.status === "FORCE_CONFIRMED" ||
    order.status === "CONFIRMED"

  return (
    <UnifiedOrderDetails
      order={order}
      locale={locale}
      dictionary={dictionary}
      backPath={ensureLocalizedPathname(
        "/dashboards/seller/orders/new-orders",
        locale
      )}
      editPath={ensureLocalizedPathname(
        `/dashboards/seller/orders/${orderId}/edit`,
        locale
      )}
      canEdit={canEdit}
    />
  )
}

export default async function SellerOrderDetailsPage({
  params,
}: OrderDetailsPageProps) {
  const { id, lang } = await params
  const dictionary = await getDictionary(lang)
  const detailsDictionary = dictionary.sellerDashboard.orders?.details

  return (
    <Suspense fallback={<UnifiedOrderDetailsSkeleton />}>
      <OrderDetailsContent
        orderId={id}
        locale={lang}
        dictionary={detailsDictionary}
      />
    </Suspense>
  )
}
