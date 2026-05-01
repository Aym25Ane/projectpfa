"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  Ban,
  Calendar,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
  Package2,
  Phone,
  RotateCcw,
  ShoppingBag,
  XCircle,
} from "lucide-react"

import type { OrderStatus } from "@prisma/client"
import type { SellerCustomerDetail } from "../_lib/types"
import type { SellerDashboardDictionary } from "@/types"

import { formatDate, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

interface CustomerDetailSheetProps {
  customer: SellerCustomerDetail | null
  locale: string
  dictionary: SellerDashboardDictionary["customers"]
  open: boolean
  loading?: boolean
  onOpenChange: (open: boolean) => void
}

function getStatusTone(status: OrderStatus) {
  switch (status) {
    case "COMPLETED":
      return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
    case "RETURNED":
      return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"
    case "CANCELLED":
      return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
    default:
      return "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300"
  }
}

export function CustomerDetailSheet({
  customer,
  locale,
  dictionary,
  open,
  loading = false,
  onOpenChange,
}: CustomerDetailSheetProps) {
  const detailDictionary = dictionary.detail
  const whatsappNumber = customer
    ? toWhatsAppNumber(customer.phone)
    : undefined

  const handleCopyPhone = React.useCallback(async () => {
    if (!customer) return

    try {
      await navigator.clipboard.writeText(customer.phone)
      toast.success(detailDictionary.copySuccess)
    } catch (_error) {
      toast.error(detailDictionary.copyError)
    }
  }, [customer, detailDictionary.copyError, detailDictionary.copySuccess])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-hidden p-0 sm:max-w-[430px]">
        {loading ? (
          <DrawerSkeleton />
        ) : customer ? (
          <div className="flex h-full flex-col bg-background dark:bg-slate-950">
            <SheetHeader className="border-b border-border px-3 py-2.5 dark:border-white/10">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <SheetTitle className="truncate text-[1.05rem] font-semibold tracking-tight">
                    {customer.name || dictionary.list.unknownCustomer}
                  </SheetTitle>
                  <SheetDescription className="mt-1 text-[11px]">
                    {customer.phone}
                  </SheetDescription>
                </div>

                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 rounded-sm"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                  </Button>
                </SheetClose>
              </div>
            </SheetHeader>

            <ScrollArea className="h-[calc(100vh-70px)]">
              <div className="space-y-3 p-3">
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_auto_auto]">
                    <Button asChild className="h-8 rounded-sm text-[11px]">
                      <Link href="/dashboards/seller/orders/new">
                        {detailDictionary.createOrder}
                      </Link>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      className="h-8 rounded-sm px-3 text-[11px]"
                      onClick={handleCopyPhone}
                    >
                      <Copy className="mr-1.5 h-3 w-3" />
                      {detailDictionary.copyPhone}
                    </Button>

                    <Button
                      asChild
                      variant="outline"
                      className="h-8 rounded-sm px-3 text-[11px]"
                    >
                      <Link
                        href={`https://wa.me/${whatsappNumber}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle className="mr-1.5 h-3 w-3" />
                        {detailDictionary.whatsapp}
                      </Link>
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3 w-3" />
                      {customer.lastDestinationCityName || dictionary.list.noCity}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3 w-3" />
                      {customer.phone}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <StatCard
                    icon={Calendar}
                    label={detailDictionary.metrics.firstOrder}
                    value={formatDate(customer.firstOrderAt, undefined, locale)}
                  />
                  <StatCard
                    icon={Calendar}
                    label={detailDictionary.metrics.lastOrder}
                    value={formatDate(customer.lastOrderAt, undefined, locale)}
                  />
                  <StatCard
                    icon={ShoppingBag}
                    label={detailDictionary.metrics.totalRevenue}
                    value={formatPrice(customer.totalRevenue, undefined, locale)}
                    highlighted
                  />
                  <StatCard
                    icon={ShoppingBag}
                    label={detailDictionary.metrics.averageOrder}
                    value={formatPrice(
                      customer.averageOrderValue,
                      undefined,
                      locale
                    )}
                  />
                  <StatCard
                    icon={Package2}
                    label={detailDictionary.metrics.totalOrders}
                    value={String(customer.totalOrders)}
                  />
                  <StatCard
                    icon={CheckCircle2}
                    label={detailDictionary.metrics.completedOrders}
                    value={String(customer.completedOrders)}
                    valueClassName="text-emerald-600 dark:text-emerald-400"
                  />
                  <StatCard
                    icon={RotateCcw}
                    label={detailDictionary.statuses.RETURNED}
                    value={String(customer.returnedOrders)}
                    valueClassName="text-amber-600 dark:text-amber-400"
                  />
                  <StatCard
                    icon={XCircle}
                    label={detailDictionary.statuses.CANCELLED}
                    value={String(customer.cancelledOrders)}
                    valueClassName="text-rose-600 dark:text-rose-400"
                  />
                </div>

                {customer.isBlacklisted ? (
                  <div className="rounded-sm border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] dark:border-rose-500/20 dark:bg-rose-500/10">
                    <div className="flex items-center gap-1.5 font-medium text-rose-700 dark:text-rose-300">
                      <Ban className="h-3 w-3" />
                      {detailDictionary.blacklisted}
                    </div>
                    {customer.blacklistReason ? (
                      <p className="mt-1.5 text-rose-700/90 dark:text-rose-300/90">
                        {customer.blacklistReason}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <section>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-foreground">
                    {detailDictionary.recentOrdersTitle}
                  </h3>
                  <div className="mt-1.5 space-y-1.5">
                    {customer.recentOrders.length ? (
                      customer.recentOrders.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-sm border border-border bg-card p-2.5 shadow-sm dark:border-white/10 dark:bg-slate-950/70"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-foreground">
                                  {order.orderNumber}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full border px-1.5 py-0.5 text-[9px] font-medium",
                                    getStatusTone(order.status)
                                  )}
                                >
                                  {detailDictionary.statuses[order.status]}
                                </span>
                              </div>
                              <div className="mt-1 text-[10px] text-muted-foreground">
                                {order.destinationCityName || dictionary.list.noCity}
                                {" · "}
                                {formatDate(
                                  order.createdAt,
                                  { month: "short", day: "numeric", year: "numeric" },
                                  locale
                                )}
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="text-[0.9rem] font-semibold tracking-tight text-foreground">
                                {formatPrice(order.totalPrice, undefined, locale)}
                              </div>
                              <div className="mt-0.5 text-[10px] text-muted-foreground">
                                +{formatPrice(order.deliveryFeeAmount, undefined, locale)}{" "}
                                delivery
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <EmptyHint label={detailDictionary.emptyOrders} />
                    )}
                  </div>
                </section>

                <section>
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-foreground">
                    {detailDictionary.topProductsTitle}
                  </h3>
                  <div className="mt-1.5 space-y-1.5">
                    {customer.topProducts.length ? (
                      customer.topProducts.map((product) => (
                        <div
                          key={product.assignmentId}
                          className="rounded-sm border border-border bg-card p-2.5 shadow-sm dark:border-white/10 dark:bg-slate-950/70"
                        >
                          <div className="text-[11px] font-medium text-foreground">
                            {product.productName}
                          </div>
                          <div className="mt-1 text-[10px] text-muted-foreground">
                            {product.variantName}
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                            <span className="text-muted-foreground">
                              {detailDictionary.quantityLabel}: {product.quantity}
                            </span>
                            <span className="text-[11px] font-semibold text-foreground">
                              {formatPrice(product.revenue, undefined, locale)}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <EmptyHint label={detailDictionary.emptyProducts} />
                    )}
                  </div>
                </section>
              </div>
            </ScrollArea>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function toWhatsAppNumber(phone: string) {
  const digits = phone.replace(/\D/g, "")

  if (digits.startsWith("212")) {
    return digits
  }

  if (digits.startsWith("0")) {
    return `212${digits.slice(1)}`
  }

  return digits
}

function StatCard({
  icon: Icon,
  label,
  value,
  highlighted = false,
  valueClassName,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  highlighted?: boolean
  valueClassName?: string
}) {
  return (
    <div
      className={cn(
        "rounded-sm border px-2.5 py-2",
        highlighted
          ? "border-primary/35 bg-primary/5 dark:border-primary/20 dark:bg-primary/10"
          : "border-border bg-card dark:border-white/10 dark:bg-slate-950/70"
      )}
    >
      <div className="flex items-center gap-1.5 text-[9px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
        <Icon className="h-3 w-3" />
        {label}
      </div>
      <div
        className={cn(
          "mt-1 text-[0.86rem] font-semibold tracking-tight text-foreground",
          valueClassName
        )}
      >
        {value}
      </div>
    </div>
  )
}

function EmptyHint({ label }: { label: string }) {
  return (
    <div className="rounded-sm border border-dashed border-border px-3 py-6 text-center text-[11px] text-muted-foreground dark:border-white/10">
      {label}
    </div>
  )
}

function DrawerSkeleton() {
  return (
    <div className="flex h-full flex-col bg-background dark:bg-slate-950">
      <div className="border-b border-border px-3 py-2.5 dark:border-white/10">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="mt-2 h-4 w-24" />
      </div>

      <div className="space-y-3 p-3">
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_auto_auto]">
          <Skeleton className="h-8 rounded-sm" />
          <Skeleton className="h-8 rounded-sm" />
          <Skeleton className="h-8 rounded-sm" />
        </div>

        <div className="flex gap-3">
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3.5 w-24" />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-14 rounded-sm" />
          ))}
        </div>

        <div className="space-y-1.5">
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 rounded-sm" />
          ))}
        </div>
      </div>
    </div>
  )
}
