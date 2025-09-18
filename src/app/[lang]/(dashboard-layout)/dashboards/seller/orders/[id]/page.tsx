import { Suspense } from "react"
import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft, Package, User, MapPin, CreditCard, Truck, Calendar, FileText } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"

import { formatDate, formatPrice } from "@/lib/format"
import { getOrderById } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { OrderStatusBadge, PaymentStatusBadge, OrderItemsList, OrderTimeline } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components"
import { auth } from "@/auth"

interface OrderDetailsPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

async function OrderDetailsContent({ orderId }: { orderId: string }) {
  // Get current session and verify seller access
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/sign-in")
  }

  const order = await getOrderById(parseInt(orderId))

  if (!order) {
    notFound()
  }

  // Verify that this order belongs to the current seller
  if (order.sellerId !== session.user.id) {
    redirect("/dashboards/seller/orders")
  }

  const orderNumber = order.orderNumber
  const totalQuantity = order.orderItems.reduce((sum: number, item: any) => sum + item.quantity, 0)

  // Calculate seller profit
  const totalCostPrice = order.orderItems.reduce((sum: any, item: any) => sum + (item.price * item.quantity), 0)
  const deliveryFee = order.deliveryFeeAmount || 0
  const sellerProfit = order.totalPrice - totalCostPrice - deliveryFee

  return (
    <section className="container p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboards/seller/orders">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to My Orders
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Order {orderNumber}</h1>
            <p className="text-muted-foreground">
              Created on {formatDate(order.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Order Items ({totalQuantity} items)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrderItemsList items={order.orderItems} />
            </CardContent>
          </Card>

          {/* Order Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Order Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTimeline order={order} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Customer Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Customer Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="font-medium">{order.customer.name}</p>
                <p className="text-sm text-muted-foreground">{order.customer.phone}</p>
                {order.customer.isBlacklisted && (
                  <Badge variant="destructive" className="mt-1">
                    Blacklisted
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Delivery Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Delivery Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Delivery Address</p>
                <p className="text-sm text-muted-foreground">{order.address}</p>
              </div>
              <div>
                <p className="text-sm font-medium">City</p>
                <p className="text-sm text-muted-foreground">{order.deliveryFee.city}</p>
              </div>
              <div>
                <p className="text-sm font-medium">Delivery Fee</p>
                <p className="text-sm font-medium text-green-600">
                  {formatPrice(order.deliveryFee.fee)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Seller Profit Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Your Profit
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Total Revenue</span>
                  <span>{formatPrice(order.totalPrice)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Cost Price</span>
                  <span>-{formatPrice(totalCostPrice)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Delivery Fee</span>
                  <span>-{formatPrice(deliveryFee)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-medium">
                  <span>Your Profit</span>
                  <span className={sellerProfit >= 0 ? "text-green-600" : "text-red-600"}>
                    {sellerProfit >= 0 ? '+' : ''}{formatPrice(sellerProfit)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Payment Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Payment Method</p>
                <p className="text-sm text-muted-foreground">
                  {order.paymentMethod.replace(/_/g, " ")}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">Payment Status</p>
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </CardContent>
          </Card>

          {/* Fulfillment Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5" />
                Fulfillment Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Fulfillment Warehouse</p>
                <p className="text-sm text-muted-foreground">{order.fulfillmentWarehouse.name}</p>
                <p className="text-xs text-muted-foreground">{order.fulfillmentWarehouse.city}</p>
              </div>
            </CardContent>
          </Card>

          {/* Notes */}
          {order.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground italic">{order.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </section>
  )
}

export default async function SellerOrderDetailsPage({ params }: OrderDetailsPageProps) {
  const { id } = await params
  
  return (
    <Suspense fallback={<OrderDetailsSkeleton />}>
      <OrderDetailsContent orderId={id} />
    </Suspense>
  )
}

function OrderDetailsSkeleton() {
  return (
    <div className="container p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="h-9 w-32" />
          <div>
            <Skeleton className="h-8 w-48 mb-2" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-16" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-40" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-32" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
