import { Suspense } from "react"
import Image from "next/image"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components"
import { getOrderById } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries"
import { auth } from "@/auth"
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  FileText,
  Package,
  Pencil,
  Truck,
  User,
  Warehouse,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { cn } from "@/lib/utils"
import { getEffectiveSellerId } from "@/lib/data-scope"
import { formatDate, formatPrice } from "@/lib/format"
import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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

const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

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
  const session = await auth()
  const localizedSignInPath = ensureLocalizedPathname("/sign-in", locale)

  if (!session?.user?.id) {
    redirect(localizedSignInPath)
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)
  const order = await getOrderById(parseInt(orderId))

  if (!order) {
    notFound()
  }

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

  // Calculate seller financials — matching order creation logic
  // costPrice = admin's selling price to seller (seller's cost per unit)
  const totalCostPrice = order.orderItems.reduce(
    (sum: number, item: any) =>
      sum +
      (item.costPrice ??
        item.productVariantAssignment?.product?.sellingPrice ??
        item.price) *
        item.quantity,
    0
  )
  const totalSellingPrice = order.totalPrice
  const deliveryFee = order.deliveryFeeAmount || 0
  const sellerProfit = totalSellingPrice - totalCostPrice - deliveryFee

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
  const localizedEditPath = ensureLocalizedPathname(
    `/dashboards/seller/orders/${orderId}/edit`,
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

  const canEdit = order.status === "NOT_CONFIRMED" || order.status === "CONFIRMED"

  return (
    <div className="space-y-3 p-2 sm:p-4">
      {/* ── Header ── */}
      <div className="space-y-3">
        {/* Back link */}
        <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" asChild>
          <Link href={localizedOrdersPath}>
            <ArrowLeft className="h-4 w-4" />
            <span className="ml-1 text-sm">
              {dictionary?.backToOrders ?? "Back to My Orders"}
            </span>
          </Link>
        </Button>

        {/* Title row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="text-lg font-bold leading-tight sm:text-xl">
              {pageTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground sm:text-sm">
              <span>{pageSubtitle}</span>
              <span className="hidden sm:inline">·</span>
              <div className="flex items-center gap-1.5">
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
          </div>
          {canEdit && (
            <Button variant="outline" size="sm" asChild className="shrink-0 self-start">
              <Link href={localizedEditPath}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                {dictionary?.editButton ?? "Edit Order"}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* ── Summary Cards — matching order creation style ── */}
      <div className="grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
        <div className="rounded-xl bg-muted/50 p-3">
          <span className="text-xs text-muted-foreground">
            {sections?.profit?.metrics?.costPrice ?? "Cost"}
          </span>
          <p className="mt-0.5 font-semibold tabular-nums">
            {formatPrice(totalCostPrice, undefined, locale)}
          </p>
        </div>
        <div className="rounded-xl bg-muted/50 p-3">
          <span className="text-xs text-muted-foreground">
            {sections?.delivery?.fee ?? "Delivery"}
          </span>
          <p className="mt-0.5 font-semibold tabular-nums">
            {formatPrice(deliveryFee, undefined, locale)}
          </p>
        </div>
        <div
          className={cn(
            "rounded-xl p-3",
            sellerProfit >= 0
              ? "bg-green-50 dark:bg-green-500/10"
              : "bg-red-50 dark:bg-red-500/10"
          )}
        >
          <span className="text-xs text-muted-foreground">
            {sections?.profit?.metrics?.profit ?? "Profit"}
          </span>
          <p
            className={cn(
              "mt-0.5 font-semibold tabular-nums",
              sellerProfit >= 0 ? "text-green-600" : "text-red-600"
            )}
          >
            {sellerProfit >= 0 ? "+" : ""}
            {formatPrice(sellerProfit, undefined, locale)}
          </p>
        </div>
        <div className="rounded-xl bg-primary/5 p-3">
          <span className="text-xs text-muted-foreground">{dictionary?.total ?? "Total"}</span>
          <p className="mt-0.5 font-bold tabular-nums text-primary">
            {formatPrice(totalSellingPrice, undefined, locale)}
          </p>
        </div>
      </div>

      {/* ── Order Items ── */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2.5 p-4">
          <div className="shrink-0 rounded-full bg-primary/10 p-1.5 text-primary">
            <Package className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">
            {sections?.items?.title ?? "Order Items"}
          </span>
          <Badge className="border-0 bg-primary/10 text-xs text-primary hover:bg-primary/20">
            {itemsCountLabel}
          </Badge>
        </div>
        <div className="border-t">
          <div className="divide-y">
            {order.orderItems.map((item: any) => (
              <div
                key={item.id}
                className="flex items-center gap-3 px-4 py-3"
              >
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted sm:h-14 sm:w-14">
                  {item.productVariantAssignment.product.images[0] ? (
                    <Image
                      src={item.productVariantAssignment.product.images[0]}
                      alt={item.productVariantAssignment.product.name}
                      fill
                      className="object-cover"
                      loading="lazy"
                      decoding="async"
                      placeholder="blur"
                      blurDataURL={BLUR_PLACEHOLDER}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <Package className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight truncate">
                    {item.productVariantAssignment.product.name}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {item.productVariantAssignment.productVariant?.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground/70">
                    {item.productVariantAssignment.productVariant?.sku}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold tabular-nums">
                    {formatPrice(item.totalPrice, undefined, locale)}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {item.quantity} × {formatPrice(item.price, undefined, locale)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Customer & Delivery ── */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-blue-100 p-1.5 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
              <User className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {sections?.customer?.title ?? "Customer"}
            </span>
            {order.customer.isBlacklisted && (
              <Badge variant="destructive" className="ml-auto text-xs">
                {sections?.customer?.blacklisted ?? "Blacklisted"}
              </Badge>
            )}
          </div>
          <div className="border-t px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{dictionary?.customerLabels?.name ?? "Name"}</span>
              <span className="font-medium">{order.customer.name}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{dictionary?.customerLabels?.phone ?? "Phone"}</span>
              <span className="font-medium tabular-nums" dir="ltr">
                {order.customer.phone}
              </span>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-orange-100 p-1.5 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
              <Truck className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {sections?.delivery?.title ?? "Delivery"}
            </span>
          </div>
          <div className="border-t px-4 py-3 space-y-2">
            <div className="flex items-start justify-between gap-4 text-sm">
              <span className="shrink-0 text-muted-foreground">
                {sections?.delivery?.address ?? "Address"}
              </span>
              <span className="font-medium text-right">{order.address}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.delivery?.city ?? "City"}
              </span>
              <span className="font-medium">{order.deliveryFee?.city}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.delivery?.fee ?? "Fee"}
              </span>
              <span className="font-semibold text-green-600 tabular-nums">
                {formatPrice(
                  order.deliveryFee?.fee ?? deliveryFee,
                  undefined,
                  locale
                )}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ── Profit Breakdown ── */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2.5 p-4">
          <div
            className={cn(
              "shrink-0 rounded-full p-1.5",
              sellerProfit >= 0
                ? "bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400"
                : "bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400"
            )}
          >
            <CreditCard className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">
            {sections?.profit?.title ?? "Your Profit"}
          </span>
        </div>
        <div className="border-t px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {sections?.profit?.metrics?.revenue ?? "Selling Price"}
            </span>
            <span className="font-medium tabular-nums">
              {formatPrice(totalSellingPrice, undefined, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {sections?.profit?.metrics?.costPrice ?? "Cost Price"}
            </span>
            <span className="font-medium tabular-nums text-muted-foreground">
              −{formatPrice(totalCostPrice, undefined, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {sections?.profit?.metrics?.deliveryFee ?? "Delivery Fee"}
            </span>
            <span className="font-medium tabular-nums text-muted-foreground">
              −{formatPrice(deliveryFee, undefined, locale)}
            </span>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">
              {sections?.profit?.metrics?.profit ?? "Your Profit"}
            </span>
            <span
              className={cn(
                "font-bold tabular-nums",
                sellerProfit >= 0 ? "text-green-600" : "text-red-600"
              )}
            >
              {sellerProfit >= 0 ? "+" : ""}
              {formatPrice(sellerProfit, undefined, locale)}
            </span>
          </div>
        </div>
      </section>

      {/* ── Payment & Fulfillment ── */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-purple-100 p-1.5 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400">
              <CreditCard className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {sections?.payment?.title ?? "Payment"}
            </span>
          </div>
          <div className="border-t px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.payment?.method ?? "Method"}
              </span>
              <span className="font-medium">{paymentMethodLabel}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.payment?.status ?? "Status"}
              </span>
              <PaymentStatusBadge
                status={order.paymentStatus}
                labels={paymentStatusLabels}
              />
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-teal-100 p-1.5 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
              <Warehouse className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {sections?.fulfillment?.title ?? "Fulfillment"}
            </span>
          </div>
          <div className="border-t px-4 py-3 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.fulfillment?.warehouse ?? "Warehouse"}
              </span>
              <span className="font-medium">
                {order.fulfillmentWarehouse?.name}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.fulfillment?.city ?? "City"}
              </span>
              <span className="font-medium">
                {order.fulfillmentWarehouse?.city ?? "-"}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* ── Timeline ── */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2.5 p-4">
          <div className="shrink-0 rounded-full bg-indigo-100 p-1.5 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
            <Calendar className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">
            {sections?.timeline?.title ?? "Timeline"}
          </span>
        </div>
        <div className="border-t px-4 py-3">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-green-500" />
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {sections?.timeline?.steps?.NOT_CONFIRMED?.label ??
                    "Order Placed"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formattedDate}
                </p>
              </div>
            </div>
            {(order.status === "CONFIRMED" ||
              order.status === "PROCESSING") && (
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500" />
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {sections?.timeline?.steps?.CONFIRMED?.label ??
                      "Order Confirmed"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {sections?.timeline?.steps?.CONFIRMED?.description ??
                      "Order has been confirmed"}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Notes ── */}
      {order.notes && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-amber-100 p-1.5 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              <FileText className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {sections?.notes?.title ?? "Notes"}
            </span>
          </div>
          <div className="border-t px-4 py-3">
            <p className="text-sm text-muted-foreground italic">
              {order.notes}
            </p>
          </div>
        </section>
      )}
    </div>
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
    <div className="space-y-3 p-2 sm:p-4">
      <div className="space-y-3">
        <Skeleton className="h-8 w-36" />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-6 w-52" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-5 w-16" />
            </div>
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-xl bg-muted/50 p-3 space-y-1.5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border">
        <div className="p-4">
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="border-t divide-y">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="h-12 w-12 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <div className="space-y-1.5 text-right">
                <Skeleton className="h-4 w-16 ml-auto" />
                <Skeleton className="h-3 w-20 ml-auto" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {[1, 2].map((i) => (
          <div key={i} className="overflow-hidden rounded-xl border">
            <div className="p-4">
              <Skeleton className="h-5 w-28" />
            </div>
            <div className="border-t px-4 py-3 space-y-2">
              {[1, 2].map((j) => (
                <div key={j} className="flex justify-between">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-4 w-24" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
