import * as React from "react"
import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"

import type { LocaleType } from "@/types"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { getDictionary } from "@/lib/get-dictionary"
import { isSellerEditableOrderStatus } from "@/lib/order-risk/order-status"

import { Skeleton } from "@/components/ui/skeleton"
import { SinglePageOrderEdit } from "../../../../admin/orders/[id]/edit/_components/single-page-order-edit"
import { getOrderForEdit } from "../../../../admin/orders/[id]/edit/_lib/queries"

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

  // Check seller authorization
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Fetch order data and dictionary in parallel
  const [order, fullDictionary] = await Promise.all([
    getOrderForEdit(orderId),
    getDictionary(locale),
  ])

  if (!order) {
    notFound()
  }

  // Verify the order belongs to this seller (or parent seller for team members)
  if (order.sellerId !== effectiveSellerId) {
    redirect("/dashboards/seller/orders")
  }

  // Sellers can only edit orders in NOT_CONFIRMED, FORCE_CONFIRMED, or CONFIRMED status
  // PROCESSING, IN_DELIVERY, COMPLETED, RETURNED, CANCELLED orders cannot be edited by sellers
  if (!isSellerEditableOrderStatus(order.status)) {
    redirect(`/dashboards/seller/orders/${orderId}`)
  }

  const editDictionary = fullDictionary.sellerDashboard.orders?.edit
  const createDictionary = fullDictionary.sellerDashboard.orders?.create

  return (
    <div className="p-2 sm:p-4">
      <Suspense fallback={<EditOrderPageSkeleton />}>
        <SinglePageOrderEdit
          orderId={orderId}
          order={order}
          isSellerContext={true}
          dictionary={editDictionary}
          createDictionary={createDictionary}
        />
      </Suspense>
    </div>
  )
}

function EditOrderPageSkeleton() {
  return (
    <div className="space-y-3">
      {/* Warehouse bar skeleton */}
      <div className="flex items-center gap-3 rounded-xl border p-3">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <div className="flex-1 space-y-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48" />
        </div>
        <Skeleton className="h-5 w-12" />
      </div>

      {/* Customer section skeleton */}
      <div className="rounded-xl border p-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-36" />
        </div>
      </div>

      {/* Products skeleton */}
      <div className="rounded-xl border">
        <div className="p-4 flex items-center gap-2.5">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="border-t p-4">
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      </div>

      {/* Cart skeleton */}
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
