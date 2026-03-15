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
                select: { name: true },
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
    <Shell className="gap-6">
      <div className="flex items-center gap-4">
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
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">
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

      <div className="grid gap-6 md:grid-cols-3">
        {/* Summary cards */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              {td.requestedAmountCard}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatPrice(withdrawal.requestedAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              {td.fromOrders.replace("{count}", String(withdrawal.orderCount))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              {td.approvedAmountCard}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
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

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              {td.requestedOn}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Date(withdrawal.requestedAt).toLocaleDateString()}
            </div>
            <p className="text-xs text-muted-foreground">
              {new Date(withdrawal.requestedAt).toLocaleTimeString()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Timeline */}
      <Card>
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
                  <p className="font-medium">
                    {td.timelineSteps.underReview}
                  </p>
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
                      {withdrawal.paymentRef &&
                        ` (${withdrawal.paymentRef})`}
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
      <Card>
        <CardHeader>
          <CardTitle>
            {td.includedOrders.replace(
              "{count}",
              String(withdrawal.benefits.length)
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{td.columns.order}</TableHead>
                  <TableHead>{td.columns.customer}</TableHead>
                  <TableHead>{td.columns.orderTotal}</TableHead>
                  <TableHead>{td.columns.deliveryFee}</TableHead>
                  <TableHead>{td.columns.status}</TableHead>
                  <TableHead className="text-right">
                    {td.columns.yourBenefit}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withdrawal.benefits.map((benefit) => (
                  <TableRow
                    key={benefit.id}
                    className={benefit.isVoided ? "opacity-50" : ""}
                  >
                    <TableCell className="font-medium">
                      {benefit.order.orderNumber}
                    </TableCell>
                    <TableCell>
                      {benefit.order.customer?.name || "N/A"}
                    </TableCell>
                    <TableCell>
                      {formatPrice(benefit.order.totalPrice)}
                    </TableCell>
                    <TableCell>
                      {formatPrice(benefit.order.deliveryFeeAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={benefit.isVoided ? "destructive" : "outline"}
                      >
                        {benefit.isVoided ? td.voided : benefit.order.status}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold ${
                        benefit.isVoided
                          ? "text-red-500 line-through"
                          : "text-green-600"
                      }`}
                    >
                      {formatPrice(benefit.benefitAmount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </Shell>
  )
}



