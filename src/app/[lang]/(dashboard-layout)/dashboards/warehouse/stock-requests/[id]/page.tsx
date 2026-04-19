import { Suspense } from "react"
import Link from "next/link"
import { notFound } from "next/navigation"
import {
  ArrowLeft,
  Building,
  Clock,
  Edit,
  FileText,
  Package,
  Truck,
  User,
} from "lucide-react"

import { formatDate } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  StockRequestItemsList,
  StockRequestPriorityBadge,
  StockRequestStatusBadge,
  StockRequestTimeline,
} from "./_components"
import { getStockRequestById, getStockRequestTimeline } from "./_lib/queries"

interface StockRequestDetailsPageProps {
  params: Promise<{
    id: string
    lang: string
  }>
}

async function StockRequestDetailsContent({
  requestId,
  locale,
}: {
  requestId: string
  locale: string
}) {
  const [stockRequest, timeline] = await Promise.all([
    getStockRequestById(requestId),
    getStockRequestTimeline(requestId),
  ])

  if (!stockRequest) {
    notFound()
  }

  const totalItems = stockRequest.items.reduce(
    (sum: number, item: any) => sum + item.requestedQuantity,
    0
  )
  const approvedItems = stockRequest.items.reduce(
    (sum: number, item: any) => sum + (item.approvedQuantity || 0),
    0
  )

  return (
    <section className="container p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <Link
              href={ensureLocalizedPathname(
                "/dashboards/warehouse/stock-requests",
                locale
              )}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Stock Requests
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              Request {stockRequest.requestNumber}
            </h1>
            <p className="text-muted-foreground">
              Created on {formatDate(stockRequest.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StockRequestStatusBadge status={stockRequest.status} />
          <StockRequestPriorityBadge priority={stockRequest.priority} />
          {stockRequest.status === "PENDING" && (
            <Button size="sm" asChild>
              <Link
                href={ensureLocalizedPathname(
                  `/dashboards/warehouse/stock-requests/${requestId}/edit`,
                  locale
                )}
              >
                <Edit className="h-4 w-4 mr-2" />
                Edit Request
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Request Items */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Requested Items ({totalItems} items
                {approvedItems > 0 ? `, ${approvedItems} approved` : ""})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <StockRequestItemsList
                items={stockRequest.items}
                requestStatus={stockRequest.status}
              />
            </CardContent>
          </Card>

          {/* Request Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Request Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <StockRequestTimeline timeline={timeline} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Request Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Request Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Request Number</p>
                <p className="text-sm text-muted-foreground">
                  {stockRequest.requestNumber}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">Status</p>
                <StockRequestStatusBadge status={stockRequest.status} />
              </div>
              <div>
                <p className="text-sm font-medium">Priority</p>
                <StockRequestPriorityBadge priority={stockRequest.priority} />
              </div>
              <div>
                <p className="text-sm font-medium">Source Type</p>
                <Badge variant="outline">
                  {stockRequest.sourceType === "MAIN_STOCK"
                    ? "Main Warehouse"
                    : "Warehouse Stock"}
                </Badge>
              </div>
              <div>
                <p className="text-sm font-medium">Created Date</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(stockRequest.createdAt)}
                </p>
              </div>
              {stockRequest.updatedAt !== stockRequest.createdAt && (
                <div>
                  <p className="text-sm font-medium">Last Updated</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(stockRequest.updatedAt)}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Requester Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Requester Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Requested By</p>
                <p className="text-sm text-muted-foreground">
                  {stockRequest.requester.firstName}{" "}
                  {stockRequest.requester.lastName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {stockRequest.requester.email}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">Requesting Warehouse</p>
                <p className="text-sm text-muted-foreground">
                  {stockRequest.requestingWarehouse.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {stockRequest.requestingWarehouse.city}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Source Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {stockRequest.sourceType === "MAIN_STOCK" ? (
                  <Building className="h-5 w-5" />
                ) : (
                  <Truck className="h-5 w-5" />
                )}
                Source Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">Source Type</p>
                <Badge
                  variant={
                    stockRequest.sourceType === "MAIN_STOCK"
                      ? "default"
                      : "secondary"
                  }
                >
                  {stockRequest.sourceType === "MAIN_STOCK"
                    ? "Main Warehouse"
                    : "Warehouse"}
                </Badge>
              </div>
              {stockRequest.sourceWarehouse && (
                <div>
                  <p className="text-sm font-medium">Source Warehouse</p>
                  <p className="text-sm text-muted-foreground">
                    {stockRequest.sourceWarehouse.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {stockRequest.sourceWarehouse.city}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Review Information */}
          {stockRequest.reviewer && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Review Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-sm font-medium">Reviewed By</p>
                  <p className="text-sm text-muted-foreground">
                    {stockRequest.reviewer.firstName}{" "}
                    {stockRequest.reviewer.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {stockRequest.reviewer.email}
                  </p>
                </div>
                {stockRequest.reviewedAt && (
                  <div>
                    <p className="text-sm font-medium">Review Date</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(stockRequest.reviewedAt)}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Request Notes */}
          {stockRequest.requestNotes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Request Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground italic">
                  {stockRequest.requestNotes}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Admin Notes */}
          {stockRequest.adminNotes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Admin Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground italic">
                  {stockRequest.adminNotes}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Rejection Reason */}
          {stockRequest.rejectionReason && (
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-red-600">
                  <FileText className="h-5 w-5" />
                  Rejection Reason
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-red-600">
                  {stockRequest.rejectionReason}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </section>
  )
}

export default async function StockRequestDetailsPage({
  params,
}: StockRequestDetailsPageProps) {
  const { id, lang } = await params
  const locale = resolveLocaleParam(lang)

  return (
    <Suspense fallback={<StockRequestDetailsSkeleton />}>
      <StockRequestDetailsContent requestId={id} locale={locale} />
    </Suspense>
  )
}

function StockRequestDetailsSkeleton() {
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

          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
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
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
