"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  ClipboardList,
  Clock,
  History,
  MapPin,
  Package,
  Phone,
  QrCode,
  Truck,
} from "lucide-react"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { useDeliveryDictionary } from "./delivery-i18n-provider"
import {
  formatDeliveryCopy,
  getLocalizedDeliveryStatusLabel,
  translateDeliveryError,
} from "../_lib/delivery-i18n"
import {
  getDeliveryPersonnel,
  getMyDeliveries,
  getMyPendingRequests,
  getTodayStats,
  toggleAvailability,
  toggleShift,
} from "../_lib/actions"

interface DeliveryHomeProps {
  locale: string
}

export function DeliveryHome({ locale }: DeliveryHomeProps) {
  const t = useDeliveryDictionary()
  const [personnel, setPersonnel] = React.useState<any>(null)
  const [stats, setStats] = React.useState<any>(null)
  const [deliveries, setDeliveries] = React.useState<any[]>([])
  const [pendingRequests, setPendingRequests] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [toggling, setToggling] = React.useState(false)

  const loadData = React.useCallback(async () => {
    setLoading(true)
    try {
      const [personnelRes, statsRes, deliveriesRes, requestsRes] =
        await Promise.all([
          getDeliveryPersonnel(),
          getTodayStats(),
          getMyDeliveries(),
          getMyPendingRequests(),
        ])

      if (personnelRes.personnel) setPersonnel(personnelRes.personnel)
      if (statsRes.data) setStats(statsRes.data)
      if (deliveriesRes.data) setDeliveries(deliveriesRes.data)
      if (requestsRes.data) setPendingRequests(requestsRes.data)
    } catch (_error) {
      toast.error(t.errors.loadData)
    } finally {
      setLoading(false)
    }
  }, [t.errors.loadData])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleToggleShift = async () => {
    setToggling(true)
    try {
      const result = await toggleShift()
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        setPersonnel((p: any) => ({ ...p, isOnDuty: result.data?.isOnDuty }))
        toast.success(
          result.data?.isOnDuty ? t.toasts.shiftStarted : t.toasts.shiftEnded
        )
      }
    } finally {
      setToggling(false)
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleToggleAvailability = async () => {
    setToggling(true)
    try {
      const result = await toggleAvailability()
      if (result.error) {
        toast.error(translateDeliveryError(result.error, t))
      } else {
        setPersonnel((p: any) => ({
          ...p,
          isAvailable: result.data?.isAvailable,
        }))
      }
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return <DeliveryHomeSkeleton />
  }

  if (!personnel) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <Truck className="mb-4 h-16 w-16 text-muted-foreground" />
        <h2 className="text-xl font-semibold">{t.home.noProfileTitle}</h2>
        <p className="mt-2 text-muted-foreground">
          {t.home.noProfileDescription}
          <br />
          {t.home.noProfileContact}
        </p>
      </div>
    )
  }

  const activeDeliveries = deliveries.filter((d) =>
    ["PICKED_UP", "IN_PROGRESS", "DISTRIBUTION"].includes(d.status)
  )

  return (
    <div className="flex flex-col gap-5 p-4 pb-24 sm:gap-6 sm:p-6">
      {/* Header Section */}
      <div className="flex items-center justify-between rounded-2xl border bg-card p-5 shadow-sm">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {formatDeliveryCopy(t.home.greeting, {
              name:
                personnel.user?.firstName ??
                personnel.user?.name ??
                t.home.fallbackDriver,
            })}
          </h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-primary/50 animate-pulse" />
            <span>
              {personnel.warehouses?.length > 0
                ? personnel.warehouses
                    .map((warehouse: any) => warehouse.name)
                    .join(", ")
                : personnel.warehouse?.name ?? t.common.noWarehouseAssigned}
            </span>
          </div>
        </div>
        <Badge
          variant={personnel.isOnDuty ? "default" : "outline"}
          className={cn(
            "px-4 py-1.5 min-w-[90px] justify-center text-sm transition-all",
            personnel.isOnDuty
              ? "bg-primary hover:bg-primary/90 shadow-md shadow-primary/20"
              : "border-muted-foreground/30 text-muted-foreground hover:bg-muted"
          )}
        >
          {personnel.isOnDuty ? t.home.onDuty : t.home.offDuty}
        </Badge>
      </div>

      {/* Shift Toggle */}
      <Card className="border bg-card shadow-sm">
        <CardContent className="flex items-center justify-between p-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-foreground">
              {t.home.workStatus}
            </span>
            <span className="text-xs text-muted-foreground">
              {personnel.isOnDuty
                ? t.home.workStatusOn
                : t.home.workStatusOff}
            </span>
          </div>
          <Switch
            checked={personnel.isOnDuty}
            onCheckedChange={handleToggleShift}
            disabled={toggling}
            className="data-[state=checked]:bg-primary"
          />
        </CardContent>
      </Card>

      {/* Stats Overview */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/15 text-sky-500">
              <Package className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              {t.home.assigned}
            </span>
          </div>
          <div className="text-2xl font-bold text-foreground sm:text-3xl">
            {stats?.assigned ?? 0}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
              <Truck className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              {t.home.active}
            </span>
          </div>
          <div className="text-2xl font-bold text-foreground sm:text-3xl">
            {stats?.inProgress ?? 0}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
              <ClipboardList className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              {t.home.done}
            </span>
          </div>
          <div className="text-2xl font-bold text-foreground sm:text-3xl">
            {stats?.completed ?? 0}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            {t.home.quickActions}
          </h3>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Link href={`/${locale}/delivery/scan`} className="group">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <QrCode className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">{t.home.scanPackage}</span>
            </div>
          </Link>
          <Link href={`/${locale}/delivery/orders`} className="group relative">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Package className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">{t.home.findOrders}</span>
            </div>
          </Link>
          <Link href={`/${locale}/delivery/assigned`} className="group">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <ClipboardList className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">{t.navigation.myList}</span>
            </div>
          </Link>
          <Link href={`/${locale}/delivery/history`} className="group">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <History className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">{t.home.history}</span>
            </div>
          </Link>
        </div>
      </div>

      {/* Pending Requests Section */}
      {pendingRequests.length > 0 && (
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-foreground">
                {t.home.pendingRequests}
              </h3>
              <Badge variant="secondary" className="text-xs">
                {pendingRequests.length}
              </Badge>
            </div>
            <Link
              href={`/${locale}/delivery/orders`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {t.common.viewAll}
            </Link>
          </div>
          <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Clock className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {formatDeliveryCopy(t.home.requestsAwaitingApproval, {
                    count: pendingRequests.length,
                    suffix: pendingRequests.length > 1 ? "s" : "",
                  })}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {pendingRequests[0]?.internalDelivery?.order?.orderNumber}
                  {pendingRequests.length > 1 &&
                    ` ${formatDeliveryCopy(t.home.andMore, {
                      count: pendingRequests.length - 1,
                    })}`}
                </p>
              </div>
              <Button size="sm" variant="outline" asChild className="shrink-0">
                <Link href={`/${locale}/delivery/orders`}>{t.common.track}</Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Active Deliveries */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            {t.home.activeDeliveries}
          </h3>
          {activeDeliveries.length > 0 && (
            <Link
              href={`/${locale}/delivery/assigned`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              {t.common.viewAll}
            </Link>
          )}
        </div>

        {activeDeliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 py-10 text-center">
            <div className="rounded-full bg-muted p-3">
              <Package className="h-6 w-6 text-muted-foreground/50" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              {t.home.noActiveDeliveries}
            </p>
            <p className="max-w-[200px] text-xs text-muted-foreground mt-1">
              {t.home.noActiveDeliveriesDescription}
            </p>
            <Button size="sm" variant="outline" className="mt-4" asChild>
              <Link href={`/${locale}/delivery/available`}>
                {t.common.checkAvailable}
              </Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {activeDeliveries.map((delivery) => (
              <div
                key={delivery.id}
                className="group relative flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md active:scale-[0.99]"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <h4 className="font-mono text-sm font-bold">
                        {delivery.order?.orderNumber ?? delivery.deliveryNumber}
                      </h4>
                      <Badge
                        variant="outline"
                        className="px-2 py-0 text-[10px] uppercase font-bold"
                      >
                        {getLocalizedDeliveryStatusLabel(
                          delivery.status,
                          locale,
                          t
                        )}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="line-clamp-1">
                        {delivery.recipientCity}
                      </span>
                    </div>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 rounded-full"
                    asChild
                  >
                    <Link href={`/${locale}/delivery/deliver/${delivery.id}`}>
                      <Phone className="h-4 w-4 text-primary" />
                    </Link>
                  </Button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                      {t.common.customer}
                    </span>
                    <span className="text-xs font-semibold">
                      {delivery.recipientName || t.common.guest}
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                      COD
                    </span>
                    <span className="text-xs font-bold text-primary">
                      {(delivery.codAmount || 0).toFixed(2)} MAD
                    </span>
                  </div>
                </div>

                <Link
                  href={`/${locale}/delivery/deliver/${delivery.id}`}
                  className="absolute inset-0 z-10 rounded-xl ring-2 ring-primary/0 transition-all group-hover:ring-primary/5"
                >
                  <span className="sr-only">View Details</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// Skeleton component
export function DeliveryHomeSkeleton() {
  return (
    <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
      <div className="h-14 rounded-lg bg-muted animate-pulse" />
      <div className="h-16 rounded-lg bg-muted animate-pulse" />
      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
        ))}
      </div>
      <div className="h-32 rounded-lg bg-muted animate-pulse" />
    </div>
  )
}
