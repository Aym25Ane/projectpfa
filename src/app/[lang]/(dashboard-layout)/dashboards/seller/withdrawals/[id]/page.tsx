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
import { ensureLocalizedPathname } from "@/lib/i18n"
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

const statusConfig: Record<
  string,
  {
    label: string
    variant: "default" | "secondary" | "destructive" | "outline"
    icon: React.ElementType
    description: string
  }
> = {
  PENDING: {
    label: "Pending",
    variant: "secondary",
    icon: Clock,
    description: "Awaiting admin review",
  },
  REVIEWING: {
    label: "Under Review",
    variant: "secondary",
    icon: Search,
    description: "Admin is reviewing your request",
  },
  APPROVED: {
    label: "Approved",
    variant: "default",
    icon: CheckCircle2,
    description: "Your withdrawal has been approved",
  },
  PROCESSING: {
    label: "Processing",
    variant: "default",
    icon: Loader2,
    description: "Payment is being processed",
  },
  PAID: {
    label: "Paid",
    variant: "default",
    icon: Banknote,
    description: "Payment has been completed",
  },
  REJECTED: {
    label: "Rejected",
    variant: "destructive",
    icon: XCircle,
    description: "Your withdrawal request was rejected",
  },
  CANCELLED: {
    label: "Cancelled",
    variant: "outline",
    icon: Ban,
    description: "You cancelled this request",
  },
}

export default async function WithdrawalDetailsPage(
  props: WithdrawalDetailsPageProps
) {
  const params = await props.params
  const locale = params.lang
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
              {config.label}
            </Badge>
          </div>
          <p className="text-muted-foreground">{config.description}</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Summary cards */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Requested Amount
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatPrice(withdrawal.requestedAmount)}
            </div>
            <p className="text-xs text-muted-foreground">
              from {withdrawal.orderCount} orders
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Approved Amount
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
                  Partial approval
                </p>
              )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Requested On</CardTitle>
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
          <CardTitle>Request Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium">Request Submitted</p>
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
                  <p className="font-medium">Under Review</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.reviewedAt).toLocaleString()}
                    {withdrawal.reviewer &&
                      ` by ${withdrawal.reviewer.firstName} ${withdrawal.reviewer.lastName}`}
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
                  <p className="font-medium">Approved</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.approvedAt).toLocaleString()}
                    {withdrawal.approver &&
                      ` by ${withdrawal.approver.firstName} ${withdrawal.approver.lastName}`}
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
                  <p className="font-medium">Paid</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.paidAt).toLocaleString()}
                  </p>
                  {withdrawal.paymentMethod && (
                    <p className="text-sm text-muted-foreground">
                      via {withdrawal.paymentMethod}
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
                  <p className="font-medium">Rejected</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(withdrawal.rejectedAt).toLocaleString()}
                  </p>
                  {withdrawal.rejectionReason && (
                    <p className="mt-1 text-sm text-red-600">
                      Reason: {withdrawal.rejectionReason}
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
                  <p className="font-medium">Cancelled</p>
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
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {withdrawal.sellerNotes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Your Notes
                </p>
                <p className="mt-1">{withdrawal.sellerNotes}</p>
              </div>
            )}
            {withdrawal.adminNotes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Admin Notes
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
          <CardTitle>Included Orders ({withdrawal.benefits.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Order Total</TableHead>
                  <TableHead>Delivery Fee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Your Benefit</TableHead>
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
                        {benefit.isVoided ? "Voided" : benefit.order.status}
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
