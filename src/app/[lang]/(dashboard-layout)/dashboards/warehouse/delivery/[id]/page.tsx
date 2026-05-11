import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { getDeliveryOrderDetails } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/[id]/_lib/queries"
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ExternalLink,
  MapPin,
  Package,
  Phone,
  Truck,
  User,
} from "lucide-react"

import { formatDate, formatPrice, formatRelativeTime } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { getDictionary } from "@/lib/get-dictionary"
import { resolveLocaleParam } from "@/lib/locale"
import { formatDeliveryCopy } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { StatusTimeline } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/[id]/_components/status-timeline"
import { DeliveryStatusBadge } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/delivery-status-badge"
import { Shell } from "@/components/shell"
import { getCurrentUserWarehouseId } from "../../_lib/warehouse-context"

interface WarehouseDeliveryDetailsPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function WarehouseDeliveryDetailsPage({
  params,
}: WarehouseDeliveryDetailsPageProps) {
  const { id, lang } = await params
  const locale = resolveLocaleParam(lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.warehouseDashboard.delivery

  const warehouseId = await getCurrentUserWarehouseId()

  if (!warehouseId) {
    redirect(`/${locale}/pages/warehouse-not-assigned`)
  }

  const deliveryOrder = await getDeliveryOrderDetails(id)

  if (!deliveryOrder) {
    notFound()
  }

  // Verify the delivery belongs to this warehouse
  if (deliveryOrder.warehouse.id !== warehouseId) {
    notFound()
  }

  const { order, company, warehouse, statusHistory } = deliveryOrder

  // Use the direct tracking URL from delivery order
  const trackingUrl = deliveryOrder.trackingUrl

  return (
    <Shell className="gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/warehouse/delivery",
                locale
              )}
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">
                {t.detail.delivery} #
                {deliveryOrder.trackingNumber || deliveryOrder.id.slice(-8)}
              </h1>
              <DeliveryStatusBadge
                status={deliveryOrder.currentInternalStatus}
                size="lg"
              />
            </div>
            <p className="text-muted-foreground">
              {t.detail.order}: {order.orderNumber} • {t.detail.created}{" "}
              {formatRelativeTime(deliveryOrder.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {trackingUrl && (
            <Button variant="outline" asChild>
              <a href={trackingUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" />
                {t.detail.trackParcel}
              </a>
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link
              href={ensureLocalizedPathname(
                `/dashboards/warehouse/orders/${order.id}`,
                locale
              )}
            >
              <Package className="mr-2 h-4 w-4" />
              {t.detail.viewOrder}
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Main Content - 2 columns */}
        <div className="space-y-6 md:col-span-2">
          {/* Recipient Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                {t.detail.recipientInformation}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{t.detail.name}</p>
                <p className="font-medium">{deliveryOrder.recipientName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">{t.detail.phone}</p>
                <p className="font-medium flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  {deliveryOrder.recipientPhone}
                </p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <p className="text-sm text-muted-foreground">{t.detail.address}</p>
                <p className="font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  {deliveryOrder.recipientAddress},{" "}
                  {deliveryOrder.recipientCity}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Order Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                {t.detail.orderItems}
              </CardTitle>
              <CardDescription>
                {formatDeliveryCopy(t.detail.orderItemsCount, {
                  count: order.orderItems.length,
                })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.orderItems.map(
                  (item: (typeof order.orderItems)[number]) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 rounded-lg border p-3"
                    >
                      <div className="relative h-16 w-16 rounded-md bg-muted flex items-center justify-center overflow-hidden">
                        {item.productVariantAssignment?.product.images?.[0] ? (
                          <Image
                            src={
                              item.productVariantAssignment.product.images[0]
                            }
                            alt={item.productVariantAssignment.product.name}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <Package className="h-8 w-8 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">
                          {item.productVariantAssignment?.product.name ||
                            t.detail.unknownProduct}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t.detail.sku}:{" "}
                          {item.productVariantAssignment?.productVariant.sku ||
                            t.detail.notAvailable}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">x{item.quantity}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatPrice(item.price)}
                        </p>
                      </div>
                    </div>
                  )
                )}

                <Separator />

                <div className="flex justify-between font-medium">
                  <span>{t.detail.codAmount}</span>
                  <span className="text-lg">
                    {formatPrice(deliveryOrder.codAmount || 0)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>
                    {formatDeliveryCopy(t.detail.deliveryFeeIncluded, {
                      amount: formatPrice(deliveryOrder.deliveryFeeAmount),
                    })}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>{t.detail.statusHistory}</CardTitle>
              <CardDescription>
                {t.detail.statusHistoryDescription}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <StatusTimeline history={statusHistory} copy={t.timeline} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar - 1 column */}
        <div className="space-y-6">
          {/* Delivery Company */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5" />
                {t.detail.deliveryCompany}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                {company.logo ? (
                  <div className="relative h-12 w-12 rounded-md overflow-hidden">
                    <Image
                      src={company.logo}
                      alt={company.name}
                      fill
                      className="object-contain"
                    />
                  </div>
                ) : (
                  <div className="h-12 w-12 rounded-md bg-muted flex items-center justify-center">
                    <Truck className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <p className="font-medium">{company.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {company.code}
                  </p>
                </div>
              </div>

              {deliveryOrder.trackingNumber && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    {t.detail.trackingNumber}
                  </p>
                  <p className="font-mono font-medium">
                    {deliveryOrder.trackingNumber}
                  </p>
                </div>
              )}

              {deliveryOrder.externalOrderId && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    {t.detail.externalOrderId}
                  </p>
                  <p className="font-mono text-sm">
                    {deliveryOrder.externalOrderId}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Warehouse */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                {t.detail.warehouse}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="font-medium">{warehouse.name}</p>
              <p className="text-sm text-muted-foreground">{warehouse.city}</p>
            </CardContent>
          </Card>

          {/* Seller */}
          {order.seller && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  {t.detail.seller}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="font-medium">
                  {order.seller.firstName} {order.seller.lastName}
                </p>
                {order.seller.storeName && (
                  <p className="text-sm text-muted-foreground">
                    {order.seller.storeName}
                  </p>
                )}
                <p className="text-sm flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  {order.seller.phone}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Dates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5" />
                {t.detail.timeline}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t.detail.handedOver}</span>
                <span>{formatDate(deliveryOrder.handedOverAt)}</span>
              </div>
              {deliveryOrder.pickedUpAt && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t.detail.pickedUp}</span>
                  <span>{formatDate(deliveryOrder.pickedUpAt)}</span>
                </div>
              )}
              {deliveryOrder.deliveredAt && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t.detail.delivered}</span>
                  <span>{formatDate(deliveryOrder.deliveredAt)}</span>
                </div>
              )}
              {deliveryOrder.returnedAt && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{t.detail.returned}</span>
                  <span>{formatDate(deliveryOrder.returnedAt)}</span>
                </div>
              )}
              {deliveryOrder.estimatedDeliveryDate && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    {t.detail.estimatedDelivery}
                  </span>
                  <span>{formatDate(deliveryOrder.estimatedDeliveryDate)}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </Shell>
  )
}
