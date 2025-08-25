import { Suspense } from "react"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import { getOrderById } from "../../_lib/queries"
import { EditOrderForm } from "../../_components"


interface EditOrderPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

async function EditOrderContent({ orderId }: { orderId: string }) {
  const order = await getOrderById(parseInt(orderId))

  if (!order) {
    notFound()
  }

  const orderNumber = `${order.seller.firstName}_${new Date(order.createdAt).toISOString().split('T')[0]}`

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/dashboards/admin/orders/${orderId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Order
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Edit Order {orderNumber}</h1>
            <p className="text-muted-foreground">
              Update order status, payment status, and other details
            </p>
          </div>
        </div>
      </div>

      {/* Edit Form */}
      <Card>
        <CardHeader>
          <CardTitle>Order Details</CardTitle>
        </CardHeader>
        <CardContent>
          <EditOrderForm order={order} />
        </CardContent>
      </Card>
    </div>
  )
}

export default async function EditOrderPage({ params }: EditOrderPageProps) {
  const resolvedParams = await params
  return (
    <Suspense fallback={<EditOrderSkeleton />}>
      <EditOrderContent orderId={resolvedParams.id} />
    </Suspense>
  )
}

function EditOrderSkeleton() {
  return (
    <section className="container p-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-9 w-32" />
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
