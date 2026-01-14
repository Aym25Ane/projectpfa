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
  FileText,
  MapPin,
  Package,
  Truck,
  User,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { formatDate, formatPrice } from "@/lib/format"
import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"

type SellerOrderDetailsDictionary =
  SellerDashboardDictionary["orders"]["details"]

interface OrderDetailsPageProps {
  params: Promise<{
    id: string
    lang: LocaleType
  }>
}

const formatTemplate = (
  template: string | undefined,
  values: Record<string, string>
) => {
  if (!template) return undefined

  return Object.entries(values).reduce((accumulator, [key, value]) => {
    return accumulator.replace(new RegExp(`\{${key}\}`, "g"), value)
  }, template)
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
  // Get current session and verify seller access
  const session = await auth()
  const localizedSignInPath = ensureLocalizedPathname("/sign-in", locale)

  if (!session?.user?.id) {
    redirect(localizedSignInPath)
  }

  // Get effective seller ID (handles team members)
  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  const order = await getOrderById(parseInt(orderId))

  if (!order) {
    notFound()
  }

  // Verify that this order belongs to the effective seller (or parent seller for team members)
  if (order.sellerId !== effectiveSellerId) {
    const localizedOrdersPath = ensureLocalizedPathname(
      "/dashboards/seller/orders",
      locale
    )
    redirect(localizedOrdersPath)
  }

  const orderNumber = order.orderNumber
  const totalQuantity = order.orderItems.reduce(
    (sum: number, item: any) => sum + item.quantity,
    0
  )

  // Calculate seller profit
  const totalCostPrice = order.orderItems.reduce(
    (sum: any, item: any) => sum + item.price * item.quantity,
    0
  )
  const deliveryFee = order.deliveryFeeAmount || 0
  const sellerProfit = order.totalPrice - totalCostPrice - deliveryFee

  const sections = dictionary?.sections
  const formattedDate = formatDate(order.createdAt, undefined, locale)
  const pageTitle =
    formatTemplate(dictionary?.title, {
      orderNumber: orderNumber ?? "",
    }) ?? `Order ${orderNumber}`
  const pageSubtitle =
    formatTemplate(dictionary?.createdOn, {
      date: formattedDate,
    }) ?? `Created on ${formattedDate}`

  const localizedOrdersPath = ensureLocalizedPathname(
    "/dashboards/seller/orders/new-orders",
    locale
  )

  const orderStatusLabels = dictionary?.orderStatus
  const paymentStatusLabels = dictionary?.paymentStatus
  const paymentMethodLabels = dictionary?.paymentMethods ?? {}

  const itemsCountTemplate =
    totalQuantity === 1
      ? sections?.items?.count?.singular
      : sections?.items?.count?.plural
  const fallbackItemsCountLabel =
    totalQuantity === 1 ? `(${totalQuantity} item)` : `(${totalQuantity} items)`
  const itemsCountLabel =
    formatTemplate(itemsCountTemplate, {
      count: totalQuantity.toString(),
    }) ?? fallbackItemsCountLabel

  const paymentMethodLabel =
    paymentMethodLabels[
      order.paymentMethod as keyof typeof paymentMethodLabels
    ] ?? order.paymentMethod.replace(/_/g, " ")

  return (
    <section className="container p-4">
      {/* Header */}
      <div className="flex flex-col gap-4 mb-2">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href={localizedOrdersPath}>
              <ArrowLeft className="h-4 w-4" />
              <span className="ml-2">
                {dictionary?.backToOrders ?? "Back to My Orders"}
              </span>
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 sm:ml-auto">
            <OrderStatusBadge
              status={order.status}
              labels={orderStatusLabels}
            />
            <PaymentStatusBadge
              status={order.paymentStatus}
              labels={paymentStatusLabels}
            />
          </div>
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold leading-tight md:text-3xl">
            {pageTitle}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {pageSubtitle}
          </p>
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
                <span>
                  {sections?.items?.title ?? "Order Items"}
                  {itemsCountLabel ? ` ${itemsCountLabel}` : ""}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrderItemsList
                items={order.orderItems}
                dictionary={sections?.items?.labels}
                locale={locale}
              />
            </CardContent>
          </Card>

          {/* Order Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                {sections?.timeline?.title ?? "Order Timeline"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <OrderTimeline
                order={order}
                dictionary={{ steps: sections?.timeline?.steps }}
                locale={locale}
              />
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
                {sections?.customer?.title ?? "Customer Information"}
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
                    {sections?.customer?.blacklisted ?? "Blacklisted"}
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
                {sections?.delivery?.title ?? "Delivery Information"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">
                  {sections?.delivery?.address ?? "Delivery Address"}
                </p>
                <p className="text-sm text-muted-foreground">{order.address}</p>
              </div>
              <div>
                <p className="text-sm font-medium">
                  {sections?.delivery?.city ?? "City"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {order.deliveryFee?.city}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">
                  {sections?.delivery?.fee ?? "Delivery Fee"}
                </p>
                <p className="text-sm font-medium text-green-600">
                  {formatPrice(
                    order.deliveryFee?.fee ?? deliveryFee,
                    undefined,
                    locale
                  )}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Seller Profit Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                {sections?.profit?.title ?? "Your Profit"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>
                    {sections?.profit?.metrics?.revenue ?? "Total Revenue"}
                  </span>
                  <span>
                    {formatPrice(order.totalPrice, undefined, locale)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>
                    {sections?.profit?.metrics?.costPrice ?? "Cost Price"}
                  </span>
                  <span>-{formatPrice(totalCostPrice, undefined, locale)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>
                    {sections?.profit?.metrics?.deliveryFee ?? "Delivery Fee"}
                  </span>
                  <span>-{formatPrice(deliveryFee, undefined, locale)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-medium">
                  <span>
                    {sections?.profit?.metrics?.profit ?? "Your Profit"}
                  </span>
                  <span
                    className={
                      sellerProfit >= 0 ? "text-green-600" : "text-red-600"
                    }
                  >
                    {sellerProfit >= 0 ? "+" : ""}
                    {formatPrice(sellerProfit, undefined, locale)}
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
                {sections?.payment?.title ?? "Payment Information"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">
                  {sections?.payment?.method ?? "Payment Method"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {paymentMethodLabel}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">
                  {sections?.payment?.status ?? "Payment Status"}
                </p>
                <PaymentStatusBadge
                  status={order.paymentStatus}
                  labels={paymentStatusLabels}
                />
              </div>
            </CardContent>
          </Card>

          {/* Fulfillment Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5" />
                {sections?.fulfillment?.title ?? "Fulfillment Information"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">
                  {sections?.fulfillment?.warehouse ?? "Fulfillment Warehouse"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {order.fulfillmentWarehouse?.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {sections?.fulfillment?.city
                    ? `${sections.fulfillment.city}: ${order.fulfillmentWarehouse?.city ?? "-"}`
                    : order.fulfillmentWarehouse?.city}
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
                  {sections?.notes?.title ?? "Notes"}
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

export default async function SellerOrderDetailsPage({
  params,
}: OrderDetailsPageProps) {
  const { id, lang } = await params
  const dictionary = await getDictionary(lang)
  const detailsDictionary = dictionary.sellerDashboard.orders?.details

  return (
    <Suspense fallback={<OrderDetailsSkeleton />}>
      <OrderDetailsContent
        orderId={id}
        locale={lang}
        dictionary={detailsDictionary}
      />
    </Suspense>
  )
}

function OrderDetailsSkeleton() {
  return (
    <div className="container p-4">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-32" />
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-6 w-20" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-32" />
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
