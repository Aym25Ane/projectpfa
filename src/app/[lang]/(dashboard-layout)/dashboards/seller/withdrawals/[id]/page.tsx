import * as React from "react"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { auth } from "@/auth"
import {
  ArrowLeft,
  Ban,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Search,
  XCircle,
} from "lucide-react"

import { getEffectiveSellerId } from "@/lib/data-scope"
import { formatPrice } from "@/lib/format"
import { getDictionary } from "@/lib/get-dictionary"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { resolveLocaleParam } from "@/lib/locale"
import { db } from "@/lib/prisma"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Shell } from "@/components/shell"

interface WithdrawalDetailsPageProps {
  params: Promise<{ id: string; lang: string }>
}

export default async function WithdrawalDetailsPage(
  props: WithdrawalDetailsPageProps
) {
  const params = await props.params
  const locale = resolveLocaleParam(params.lang)
  const dictionary = await getDictionary(locale)
  const t = dictionary.sellerDashboard.withdrawals
  const td = t.detail

  const statusConfig: Record<
    string,
    {
      variant: "default" | "secondary" | "destructive" | "outline"
      icon: React.ElementType
    }
  > = {
    PENDING: { variant: "secondary", icon: Clock },
    REVIEWING: { variant: "secondary", icon: Search },
    APPROVED: { variant: "default", icon: CheckCircle2 },
    PROCESSING: { variant: "default", icon: Loader2 },
    PAID: { variant: "default", icon: Banknote },
    REJECTED: { variant: "destructive", icon: XCircle },
    CANCELLED: { variant: "outline", icon: Ban },
  }

  const session = await auth()
  if (!session?.user?.id) {
    redirect(ensureLocalizedPathname("/sign-in", locale))
  }

  const effectiveSellerId = await getEffectiveSellerId(session.user.id)

  // Fetch the withdrawal with benefits
  const withdrawal = await db.sellerWithdrawal.findUnique({
    where: { id: params.id },
    include: {
      benefits: {
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              totalPrice: true,
              deliveryFeeAmount: true,
              status: true,
              createdAt: true,
              customer: {
                select: { name: true, phone: true },
              },
              fulfillmentWarehouse: {
                select: { name: true, city: true },
              },
              orderItems: {
                select: {
                  id: true,
                  quantity: true,
                  price: true,
                  totalPrice: true,
                  productVariantAssignment: {
                    select: {
                      product: { select: { name: true } },
                      productVariant: { select: { name: true, sku: true } },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { completedAt: "desc" },
      },
      reviewer: {
        select: { firstName: true, lastName: true },
      },
      approver: {
        select: { firstName: true, lastName: true },
      },
    },
  })

  if (!withdrawal) {
    notFound()
  }

  // Check ownership
  if (withdrawal.sellerId !== effectiveSellerId) {
    redirect(ensureLocalizedPathname("/dashboards/seller/withdrawals", locale))
  }

  const config = statusConfig[withdrawal.status] || statusConfig.PENDING
  const StatusIcon = config.icon
  const statusLabel =
    t.statuses[withdrawal.status as keyof typeof t.statuses] ??
    withdrawal.status
  const statusDescription =
    t.statusDescriptions[
      withdrawal.status as keyof typeof t.statusDescriptions
    ] ?? ""

  return (
    <Shell className="w-full min-w-0 gap-3 overflow-x-hidden !items-stretch sm:gap-6">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant="ghost" size="icon" asChild>
          <Link
            href={ensureLocalizedPathname(
              "/dashboards/seller/withdrawals",
              locale
            )}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <h1 className="max-w-full break-words text-lg font-bold tracking-tight sm:text-2xl">
              {withdrawal.withdrawalNumber}
            </h1>
            <Badge variant={config.variant} className="gap-1">
              <StatusIcon className="h-3 w-3" />
              {statusLabel}
            </Badge>
          </div>
          <p className="text-muted-foreground">{statusDescription}</p>
        </div>
      </div>

      <div className="grid w-full min-w-0 grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {/* Summary cards */}
        <Card>
          <CardHeader className="p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {td.requestedAmountCard}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="text-lg font-bold sm:text-2xl">
              {formatPrice(withdrawal.requestedAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {td.fromOrders.replace("{count}", String(withdrawal.orderCount))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {td.approvedAmountCard}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="text-lg font-bold sm:text-2xl">
              {withdrawal.approvedAmount !== null
                ? formatPrice(withdrawal.approvedAmount)
                : "-"}
            </div>
            {withdrawal.approvedAmount !== null &&
              withdrawal.approvedAmount !== withdrawal.requestedAmount && (
                <p className="text-xs text-muted-foreground">
                  {td.partialApproval}
                </p>
              )}
          </CardContent>
        </Card>

        <Card className="col-span-2 md:col-span-1">
          <CardHeader className="p-3 pb-2 sm:p-6 sm:pb-2">
            <CardTitle className="text-xs font-medium sm:text-sm">
              {td.requestedOn}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0 sm:p-6 sm:pt-0">
            <div className="text-lg font-bold sm:text-2xl">
              {new Date(withdrawal.requestedAt).toLocaleDateString()}
            </div>
            <p className="text-xs text-muted-foreground">
              {new Date(withdrawal.requestedAt).toLocaleTimeString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Timeline */}
      <Card className="w-full">
        <CardHeader>
          <CardTitle>{td.requestTimeline}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium">
                  {td.timelineSteps.requestSubmitted}
                </p>
                <p className="text-sm text-muted-foreground">
                  {new Date(withdrawal.requestedAt).toLocaleString()}
                </p>
              </div>
            </div>

            {withdrawal.reviewedAt && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-white">
                  <Search className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">{td.timelineSteps.underReview}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.reviewedAt).toLocaleString()}
                    {withdrawal.reviewer &&
                      ` ${td.byReviewer.replace("{name}", `${withdrawal.reviewer.firstName} ${withdrawal.reviewer.lastName}`)}`}
                  </p>
                </div>
              </div>
            )}

            {withdrawal.approvedAt && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-500 text-white">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">{td.timelineSteps.approved}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.approvedAt).toLocaleString()}
                    {withdrawal.approver &&
                      ` ${td.byReviewer.replace("{name}", `${withdrawal.approver.firstName} ${withdrawal.approver.lastName}`)}`}
                  </p>
                </div>
              </div>
            )}

            {withdrawal.paidAt && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-600 text-white">
                  <Banknote className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">{td.timelineSteps.paid}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.paidAt).toLocaleString()}
                  </p>
                  {withdrawal.paymentMethod && (
                    <p className="text-sm text-muted-foreground">
                      {td.via.replace("{method}", withdrawal.paymentMethod)}
                      {withdrawal.paymentRef && ` (${withdrawal.paymentRef})`}
                    </p>
                  )}
                </div>
              </div>
            )}

            {withdrawal.rejectedAt && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500 text-white">
                  <XCircle className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">{td.timelineSteps.rejected}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.rejectedAt).toLocaleString()}
                  </p>
                  {withdrawal.rejectionReason && (
                    <p className="mt-1 text-sm text-red-600">
                      {td.reason.replace(
                        "{reason}",
                        withdrawal.rejectionReason
                      )}
                    </p>
                  )}
                </div>
              </div>
            )}

            {withdrawal.cancelledAt && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-500 text-white">
                  <Ban className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">{td.timelineSteps.cancelled}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.cancelledAt).toLocaleString()}
                  </p>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      {(withdrawal.sellerNotes || withdrawal.adminNotes) && (
        <Card>
          <CardHeader>
            <CardTitle>{td.notes}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {withdrawal.sellerNotes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {td.sellerNotes}
                </p>
                <p className="mt-1">{withdrawal.sellerNotes}</p>
              </div>
            )}
            {withdrawal.adminNotes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {td.adminNotes}
                </p>
                <p className="mt-1">{withdrawal.adminNotes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Orders table */}
      <Card className="w-full min-w-0 border-0 bg-transparent shadow-none">
        <CardHeader className="px-0 pt-0">
          <CardTitle>
            {td.includedOrders.replace(
              "{count}",
              String(withdrawal.benefits.length)
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="min-w-0 px-0 pb-0">
          <div className="w-full overflow-x-auto rounded-md border">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[120px]">
                    {td.columns.order}
                  </TableHead>
                  <TableHead className="min-w-[130px]">
                    {td.columns.customer}
                  </TableHead>
                  <TableHead className="min-w-[180px]">Items</TableHead>
                  <TableHead className="min-w-[100px]">
                    {td.columns.orderTotal}
                  </TableHead>
                  <TableHead className="min-w-[110px]">
                    Original Price
                  </TableHead>
                  <TableHead className="min-w-[100px]">
                    {td.columns.deliveryFee}
                  </TableHead>
                  <TableHead className="min-w-[100px] text-right">
                    {td.columns.yourBenefit}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withdrawal.benefits
                  .filter((b) => !b.isVoided)
                  .map((benefit) => (
                    <TableRow key={benefit.id}>
                      <TableCell>
                        <Link
                          href={ensureLocalizedPathname(
                            `/dashboards/seller/orders/${benefit.order.id}`,
                            locale
                          )}
                          className="font-medium text-primary hover:underline"
                        >
                          {benefit.order.orderNumber}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {new Date(
                            benefit.order.createdAt
                          ).toLocaleDateString()}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">
                            {benefit.order.customer?.name || "N/A"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {benefit.order.customer?.phone || ""}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="whitespace-nowrap">
                          {benefit.order.orderItems?.map((item) => (
                            <div key={item.id} className="text-sm">
                              <span className="font-medium">
                                ● {item.productVariantAssignment?.product?.name}
                              </span>
                              <span className="text-muted-foreground">
                                {" "}
                                ({item.quantity} /{" "}
                                {item.productVariantAssignment?.productVariant
                                  ?.name ?? "-"}
                                )
                              </span>
                            </div>
                          )) ?? (
                            <span className="text-xs text-muted-foreground">
                              -
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{formatPrice(benefit.totalRevenue)}</TableCell>
                      <TableCell>
                        {formatPrice(benefit.totalCostPrice)}
                      </TableCell>
                      <TableCell>{formatPrice(benefit.deliveryFee)}</TableCell>
                      <TableCell
                        className={`text-right font-semibold ${
                          benefit.benefitAmount < 0
                            ? "text-red-600"
                            : "text-green-600"
                        }`}
                      >
                        {formatPrice(benefit.benefitAmount)}
                      </TableCell>
                    </TableRow>
                  ))}

                {/* Voided benefits */}
                {withdrawal.benefits
                  .filter((b) => b.isVoided)
                  .map((benefit) => (
                    <TableRow key={benefit.id} className="opacity-50">
                      <TableCell>
                        <p className="font-medium line-through">
                          {benefit.order.orderNumber}
                        </p>
                        <Badge variant="destructive" className="text-xs">
                          {td.voided}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {benefit.order.customer?.name || "N/A"}
                      </TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell className="text-right text-red-500 line-through">
                        {formatPrice(benefit.benefitAmount)}
                      </TableCell>
                    </TableRow>
                  ))}

                {/* Sum totals row */}
                {(() => {
                  const nonVoided = withdrawal.benefits.filter(
                    (b) => !b.isVoided
                  )
                  const sumRevenue = nonVoided.reduce(
                    (s, b) => s + b.totalRevenue,
                    0
                  )
                  const sumCost = nonVoided.reduce(
                    (s, b) => s + b.totalCostPrice,
                    0
                  )
                  const sumDelivery = nonVoided.reduce(
                    (s, b) => s + b.deliveryFee,
                    0
                  )
                  const sumBenefit = nonVoided.reduce(
                    (s, b) => s + b.benefitAmount,
                    0
                  )
                  return (
                    <TableRow className="bg-muted/50 font-semibold">
                      <TableCell colSpan={3}>
                        Total ({nonVoided.length} orders)
                      </TableCell>
                      <TableCell>{formatPrice(sumRevenue)}</TableCell>
                      <TableCell>{formatPrice(sumCost)}</TableCell>
                      <TableCell>{formatPrice(sumDelivery)}</TableCell>
                      <TableCell
                        className={`text-right ${
                          sumBenefit < 0 ? "text-red-600" : "text-green-600"
                        }`}
                      >
                        {formatPrice(sumBenefit)}
                      </TableCell>
                    </TableRow>
                  )
                })()}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </Shell>
  )
}
