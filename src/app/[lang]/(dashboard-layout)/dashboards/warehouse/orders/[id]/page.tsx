import { Suspense } from "react"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import {
  OrderItemsList,
  OrderStatusBadge,
  OrderTimeline,
  PaymentStatusBadge,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components"
import { getOrderById } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { auth } from "@/auth"
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Edit,
  FileText,
  MapPin,
  Package,
  Truck,
  User,
} from "lucide-react"

import { formatDate, formatPrice } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"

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
  locale: string
}) {
  // Get current session
  const session = await auth()
  if (!session?.user?.id) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  // Get the warehouse managed by this user
  const warehouse = await db.warehouse.findFirst({
    where: {
      managers: {
        some: { id: session.user.id },
      },
    },
    select: {
      id: true,
      name: true,
    },
  })

  if (!warehouse) {
    redirect(
      ensureLocalizedPathname("/dashboards/warehouse/no-warehouse", locale)
    )
  }

  const order = await getOrderById(parseInt(orderId))

  if (!order) {
    notFound()
  }

  // Verify this order belongs to the warehouse
  if (order.fulfillmentWarehouse.id !== warehouse.id) {
    notFound()
  }

  const orderNumber = order.orderNumber
  const totalQuantity = order.orderItems.reduce(
    (sum: number, item: any) => sum + item.quantity,
    0
  )
  const grandTotal = order.totalPrice + order.deliveryFee.fee

  return (
    <section className="container p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/warehouse/orders/new-orders",
                locale
              )}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Orders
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
          {/* Show edit button for NOT_CONFIRMED, CONFIRMED and PROCESSING orders */}
          {(order.status === "NOT_CONFIRMED" ||
            order.status === "CONFIRMED" ||
            order.status === "PROCESSING") && (
            <Button size="sm" asChild>
              <Link
                href={ensureLocalizedPathname(
                  `/dashboards/warehouse/orders/${orderId}/edit`,
                  locale
                )}
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit Order
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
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
                <p className="text-sm text-muted-foreground">
                  {order.customer.phone}
                </p>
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
                <p className="text-sm text-muted-foreground">
                  {order.deliveryFee.city}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">Delivery Fee</p>
                <p className="text-sm font-medium text-green-600">
                  {formatPrice(order.deliveryFee.fee)}
                </p>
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
              <Separator />
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>{formatPrice(order.totalPrice)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Delivery Fee</span>
                  <span>{formatPrice(order.deliveryFee.fee)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-medium">
                  <span>Grand Total</span>
                  <span className="text-green-600">
                    {formatPrice(grandTotal)}
                  </span>
                </div>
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
                <p className="text-sm font-medium">Seller</p>
                <p className="text-sm text-muted-foreground">
                  {order.seller.firstName} {order.seller.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {order.seller.email}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">Fulfillment Warehouse</p>
                <p className="text-sm text-muted-foreground">
                  {order.fulfillmentWarehouse.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {order.fulfillmentWarehouse.city}
                </p>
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
                <p className="text-sm text-muted-foreground italic">
                  {order.notes}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </section>
  )
}

export default async function WarehouseOrderDetailsPage({
  params,
}: WarehouseOrderDetailsPageProps) {
  const { id, lang } = await params
  const locale = resolveLocaleParam(lang)

  return (
    <Suspense fallback={<OrderDetailsSkeleton />}>
      <WarehouseOrderDetailsContent orderId={id} locale={locale} />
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
          <Skeleton className="h-9 w-24" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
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
