import * as React from "react"
import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { getDictionary } from "@/lib/get-dictionary"

import { Skeleton } from "@/components/ui/skeleton"
import {
  ensureSingleOrderSplitGroup,
  getOrderForEdit,
} from "../../../../admin/orders/[id]/edit/_lib/queries"
import { SellerSplitOrderEdit } from "../../new/_components/seller-split-order-edit"

interface EditOrderPageProps {
  params: Promise<{
    id: string
    lang: LocaleType
  }>
}

export default async function SellerEditOrderPage(props: EditOrderPageProps) {
  const params = await props.params
  const orderId = parseInt(params.id)
  const locale = params.lang

  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  const [order, fullDictionary] = await Promise.all([
    getOrderForEdit(orderId),
    getDictionary(locale),
  ])

  if (!order) {
    notFound()
  }

  if (order.sellerId !== effectiveSellerId) {
    redirect("/dashboards/seller/orders")
  }

  const editableStatuses: string[] = [
    "NOT_CONFIRMED",
    "FORCE_CONFIRMED",
    "CONFIRMED",
  ]
  if (!editableStatuses.includes(order.status)) {
    redirect(`/dashboards/seller/orders/${orderId}`)
  }

  const splitGroupId = await ensureSingleOrderSplitGroup(orderId)
  if (!splitGroupId) {
    redirect(`/dashboards/seller/orders/${orderId}`)
  }

  const { getSplitOrderGroupForEdit } = await import(
    "../../../../admin/orders/[id]/edit/_lib/queries"
  )
  const splitGroupData = await getSplitOrderGroupForEdit(orderId)
  if (!splitGroupData) {
    notFound()
  }

  const editDictionary = fullDictionary.sellerDashboard.orders?.edit
  const createDictionary = fullDictionary.sellerDashboard.orders?.create

  return (
    <div className="p-2 sm:p-4">
      <Suspense fallback={<EditOrderPageSkeleton />}>
        <SellerSplitOrderEdit
          locale={locale}
          groupData={splitGroupData}
          dictionary={createDictionary}
          editDictionary={editDictionary}
        />
      </Suspense>
    </div>
  )
}

function EditOrderPageSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 rounded-xl border p-3">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <div className="flex-1 space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-5 w-12" />
      </div>

      <div className="rounded-xl border p-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>

      <div className="rounded-xl border">
        <div className="p-4 flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="border-t p-4">
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      </div>

      <div className="rounded-xl border">
        <div className="p-4 flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="border-t p-4 space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  )
}
