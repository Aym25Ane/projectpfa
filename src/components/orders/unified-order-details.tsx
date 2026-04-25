import Image from "next/image"
import Link from "next/link"
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components"
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  FileText,
  GitBranch,
  Package,
  Pencil,
  Truck,
  User,
  Warehouse,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"

import { formatDate, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"

type SellerOrderDetailsDictionary =
  SellerDashboardDictionary["orders"]["details"]

type TimelineOrderStatus =
  | "NOT_CONFIRMED"
  | "FORCE_CONFIRMED"
  | "CONFIRMED"
  | "PROCESSING"
  | "IN_DELIVERY"
  | "COMPLETED"
  | "RETURNED"

interface UnifiedOrder {
  id: number
  orderNumber: string
  sellerId: string
  status: string
  paymentStatus: string
  paymentMethod: string
  totalPrice: number
  deliveryFeeAmount: number
  address: string
  notes: string | null
  createdAt: Date
  updatedAt: Date
  customer: {
    name: string | null
    phone: string
    isBlacklisted: boolean
  }
  seller: {
    firstName: string | null
    lastName: string | null
    email: string | null
  }
  fulfillmentWarehouse: {
    name: string
    city: string | null
  }
  destinationCityName?: string | null
  orderItems: Array<{
    id: number
    quantity: number
    price: number
    totalPrice: number
    costPrice?: number | null
    productVariantAssignment: {
      product: {
        name: string
        images: string[]
        sellingPrice?: number | null
      }
      productVariant?: {
        name: string
        sku: string | null
      } | null
    }
  }>
  splitGroup?: {
    id: string
    orders: Array<{
      id: number
      orderNumber: string
      status: string
      fulfillmentWarehouseId: number
      fulfillmentWarehouse: { id: number; name: string }
    }>
  } | null
}

interface UnifiedOrderDetailsProps {
  order: UnifiedOrder
  locale: LocaleType | string
  dictionary?: SellerOrderDetailsDictionary
  backPath: string
  editPath?: string
  canEdit: boolean
}

const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

const formatTemplate = (
  template: string | undefined,
  values: Record<string, string>
) => {
  if (!template) return undefined

  return Object.entries(values).reduce((accumulator, [key, value]) => {
    return accumulator.replace(new RegExp(`\\{${key}\\}`, "g"), value)
  }, template)
}

const MAIN_TIMELINE: TimelineOrderStatus[] = [
  "NOT_CONFIRMED",
  "FORCE_CONFIRMED",
  "CONFIRMED",
  "PROCESSING",
  "IN_DELIVERY",
  "COMPLETED",
]

const RETURNED_TIMELINE: TimelineOrderStatus[] = [
  "NOT_CONFIRMED",
  "FORCE_CONFIRMED",
  "CONFIRMED",
  "PROCESSING",
  "IN_DELIVERY",
  "RETURNED",
]

export function UnifiedOrderDetails({
  order,
  locale,
  dictionary,
  backPath,
  editPath,
  canEdit,
}: UnifiedOrderDetailsProps) {
  const orderNumber = order.orderNumber
  const totalQuantity = order.orderItems.reduce(
    (sum: number, item: any) => sum + item.quantity,
    0
  )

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

  const timelineKeys =
    order.status === "RETURNED" ? RETURNED_TIMELINE : MAIN_TIMELINE
  const currentTimelineIndex = timelineKeys.indexOf(
    (timelineKeys.includes(order.status as TimelineOrderStatus)
      ? order.status
      : "NOT_CONFIRMED") as TimelineOrderStatus
  )
  const timelineStepDictionary =
    (sections?.timeline?.steps as
      | Record<string, { label?: string; description?: string }>
      | undefined) ?? {}

  return (
    <div className="space-y-3 p-2 sm:p-4">
      <div className="space-y-3">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          asChild
        >
          <Link href={backPath}>
            <ArrowLeft className="h-4 w-4" />
            <span className="ml-1 text-sm">
              {dictionary?.backToOrders ?? "Back to Orders"}
            </span>
          </Link>
        </Button>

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
          {canEdit && editPath ? (
            <Button
              variant="outline"
              size="sm"
              asChild
              className="shrink-0 self-start"
            >
              <Link href={editPath}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                {dictionary?.editButton ?? "Edit Order"}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {order.splitGroup && order.splitGroup.orders.length > 1 && (
        <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950">
          <div className="shrink-0 rounded-lg bg-blue-100 p-2 dark:bg-blue-900">
            <GitBranch className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
              Split Order Group ({order.splitGroup.orders.length} orders)
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {order.splitGroup.orders.map((sibling) => (
                <Button
                  key={sibling.id}
                  variant={sibling.id === order.id ? "default" : "outline"}
                  size="sm"
                  asChild
                  className="h-6 gap-1 text-xs"
                >
                  <Link href={`${backPath}/../${sibling.id}`}>
                    {sibling.orderNumber}
                    <span className="text-[10px] opacity-70">
                      ({sibling.fulfillmentWarehouse.name})
                    </span>
                  </Link>
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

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
          <span className="text-xs text-muted-foreground">
            {dictionary?.total ?? "Total"}
          </span>
          <p className="mt-0.5 font-bold tabular-nums text-primary">
            {formatPrice(totalSellingPrice, undefined, locale)}
          </p>
        </div>
      </div>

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
              <div key={item.id} className="flex items-center gap-3 px-4 py-3">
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
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium leading-tight">
                    {item.productVariantAssignment.product.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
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
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {item.quantity} ×{" "}
                    {formatPrice(item.price, undefined, locale)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-blue-100 p-1.5 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
              <User className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {sections?.customer?.title ?? "Customer"}
            </span>
            {order.customer.isBlacklisted ? (
              <Badge variant="destructive" className="ml-auto text-xs">
                {sections?.customer?.blacklisted ?? "Blacklisted"}
              </Badge>
            ) : null}
          </div>
          <div className="space-y-2 border-t px-4 py-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {dictionary?.customerLabels?.name ?? "Name"}
              </span>
              <span className="font-medium">
                {order.customer.name || "N/A"}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {dictionary?.customerLabels?.phone ?? "Phone"}
              </span>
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
          <div className="space-y-2 border-t px-4 py-3">
            <div className="flex items-start justify-between gap-4 text-sm">
              <span className="shrink-0 text-muted-foreground">
                {sections?.delivery?.address ?? "Address"}
              </span>
              <span className="text-right font-medium">{order.address}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.delivery?.city ?? "City"}
              </span>
              <span className="font-medium">
                {order.destinationCityName ?? "Unknown city"}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {sections?.delivery?.fee ?? "Fee"}
              </span>
              <span className="font-semibold tabular-nums text-green-600">
                {formatPrice(deliveryFee, undefined, locale)}
              </span>
            </div>
          </div>
        </section>
      </div>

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
            {sections?.profit?.title ?? "Profit"}
          </span>
        </div>
        <div className="space-y-2 border-t px-4 py-3">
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
              {sections?.profit?.metrics?.profit ?? "Net Profit"}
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
          <div className="space-y-2 border-t px-4 py-3">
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
          <div className="space-y-2 border-t px-4 py-3">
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

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center gap-2.5 p-4">
          <div className="shrink-0 rounded-full bg-indigo-100 p-1.5 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
            <Calendar className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold">
            {sections?.timeline?.title ?? "Order Timeline"}
          </span>
        </div>
        <div className="border-t px-4 py-3">
          <div className="space-y-3">
            {timelineKeys.map((stepKey, index) => {
              const isCompleted = index <= currentTimelineIndex
              const isCurrent = index === currentTimelineIndex
              const dateLabel =
                index === 0
                  ? formatDate(order.createdAt, undefined, locale)
                  : isCurrent
                    ? formatDate(order.updatedAt, undefined, locale)
                    : null

              return (
                <div key={stepKey} className="flex items-start gap-3">
                  <div
                    className={cn(
                      "mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full",
                      isCompleted ? "bg-green-500" : "bg-muted-foreground/30"
                    )}
                  />
                  <div className="flex-1">
                    <p
                      className={cn(
                        "text-sm font-medium",
                        isCurrent ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {timelineStepDictionary[stepKey]?.label ??
                        stepKey.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {timelineStepDictionary[stepKey]?.description ??
                        (isCurrent
                          ? "Current status"
                          : isCompleted
                            ? "Completed"
                            : "Pending")}
                    </p>
                    {dateLabel ? (
                      <p className="text-xs text-muted-foreground/80">
                        {dateLabel}
                      </p>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {order.notes ? (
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
            <p className="text-sm italic text-muted-foreground">
              {order.notes}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  )
}

export function UnifiedOrderDetailsSkeleton() {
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
          <div key={i} className="space-y-1.5 rounded-xl bg-muted/50 p-3">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border">
        <div className="p-4">
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="divide-y border-t">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="h-12 w-12 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <div className="space-y-1.5 text-right">
                <Skeleton className="ml-auto h-4 w-16" />
                <Skeleton className="ml-auto h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
