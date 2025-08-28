import * as React from "react"
import { Suspense } from "react"
import { notFound } from "next/navigation"
import { AlertTriangle } from "lucide-react"

import { Shell } from "@/components/shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { getOrderForEdit } from "./_lib/queries"
import { SinglePageOrderEdit } from "./_components/single-page-order-edit"

interface EditOrderPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

export default async function EditOrderPage(props: EditOrderPageProps) {
  const params = await props.params
  const orderId = parseInt(params.id)

  // Fetch order data
  const order = await getOrderForEdit(orderId)
  
  if (!order) {
    notFound()
  }

  // Check if order can be edited
  if (!['PENDING', 'CONFIRMED'].includes(order.status)) {
    return (
      <Shell className="gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Cannot Edit Order
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              This order cannot be edited because its status is {order.status}. 
              Only pending and confirmed orders can be modified.
            </p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  return (
    <Shell className="gap-6">
      <Suspense fallback={<EditOrderPageSkeleton />}>
        <SinglePageOrderEdit 
          orderId={orderId}
          order={order}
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
