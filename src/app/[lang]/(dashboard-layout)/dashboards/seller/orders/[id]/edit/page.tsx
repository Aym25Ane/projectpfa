import * as React from "react"
import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"

import { getEffectiveSellerId } from "@/lib/data-scope"

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { SinglePageOrderEdit } from "../../../../admin/orders/[id]/edit/_components/single-page-order-edit"
import { Shell } from "@/components/shell"
import { getOrderForEdit } from "../../../../admin/orders/[id]/edit/_lib/queries"

interface EditOrderPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

export default async function SellerEditOrderPage(props: EditOrderPageProps) {
  const params = await props.params
  const orderId = parseInt(params.id)

  // Check seller authorization
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Fetch order data
  const order = await getOrderForEdit(orderId)

  if (!order) {
    notFound()
  }

  // Verify the order belongs to this seller (or parent seller for team members)
  if (order.sellerId !== effectiveSellerId) {
    redirect("/dashboards/seller/orders")
  }

  // Only allow editing orders in PENDING or CONFIRMED status
  // PROCESSING orders cannot be edited
  if (order.status === "PROCESSING") {
    redirect(`/dashboards/seller/orders/${orderId}`)
  }

  return (
    <Shell className="gap-6">
      <Suspense fallback={<EditOrderPageSkeleton />}>
        <SinglePageOrderEdit
          orderId={orderId}
          order={order}
          isSellerContext={true}
        />
      </Suspense>
    </Shell>
  )
}

function EditOrderPageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header skeleton */}
      <Card>
        <CardHeader>
          <div className="h-6 w-48 bg-muted animate-pulse rounded" />
          <div className="h-4 w-96 bg-muted animate-pulse rounded" />
        </CardHeader>
      </Card>

      {/* Content skeleton */}
      <div className="space-y-6">
        {/* Warehouse info skeleton */}
        <Card>
          <CardHeader>
            <div className="h-5 w-32 bg-muted animate-pulse rounded" />
          </CardHeader>
          <CardContent>
            <div className="h-20 bg-muted animate-pulse rounded-lg" />
          </CardContent>
        </Card>

        {/* Customer info skeleton */}
        <Card>
          <CardHeader>
            <div className="h-5 w-32 bg-muted animate-pulse rounded" />
          </CardHeader>
          <CardContent className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 bg-muted animate-pulse rounded" />
            ))}
          </CardContent>
        </Card>

        {/* Products skeleton */}
        <Card>
          <CardHeader>
            <div className="h-5 w-32 bg-muted animate-pulse rounded" />
          </CardHeader>
          <CardContent>
            <div className="h-64 bg-muted animate-pulse rounded" />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
