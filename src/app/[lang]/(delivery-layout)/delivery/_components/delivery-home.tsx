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
      toast.error("Failed to load data")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleToggleShift = async () => {
    setToggling(true)
    try {
      const result = await toggleShift()
      if (result.error) {
        toast.error(result.error)
      } else {
        setPersonnel((p: any) => ({ ...p, isOnDuty: result.data?.isOnDuty }))
        toast.success(result.data?.isOnDuty ? "Shift started!" : "Shift ended!")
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
        toast.error(result.error)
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
        <h2 className="text-xl font-semibold">No Profile Found</h2>
        <p className="mt-2 text-muted-foreground">
          Your delivery personnel profile has not been set up yet.
          <br />
          Please contact an administrator.
        </p>
      </div>
    )
  }

  const activeDeliveries = deliveries.filter((d) =>
    ["PICKED_UP", "IN_PROGRESS", "DISTRIBUTION"].includes(d.status)
  )

  return (
    <div className="flex flex-col gap-5 p-4 sm:gap-6 sm:p-6 pb-24">
      {/* Header Section */}
      <div className="flex items-center justify-between rounded-2xl bg-gradient-to-br from-primary/5 to-primary/10 p-5 border border-primary/10">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Hi, {personnel.user.firstName}
          </h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-primary/50 animate-pulse" />
            <span>{personnel.warehouse.name}</span>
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
          {personnel.isOnDuty ? "On Duty" : "Off Duty"}
        </Badge>
      </div>

      {/* Shift Toggle */}
      <Card className="border-none shadow-sm bg-muted/30">
        <CardContent className="flex items-center justify-between p-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-foreground">
              Work Status
            </span>
            <span className="text-xs text-muted-foreground">
              {personnel.isOnDuty
                ? "You are visible and can receive orders"
                : "You are offline and won't receive orders"}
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
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              <Package className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              Assigned
            </span>
          </div>
          <div className="text-2xl font-bold text-foreground sm:text-3xl">
            {stats?.assigned ?? 0}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400">
              <Truck className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              Active
            </span>
          </div>
          <div className="text-2xl font-bold text-foreground sm:text-3xl">
            {stats?.inProgress ?? 0}
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4 shadow-sm transition-all hover:shadow-md">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400">
              <ClipboardList className="h-3.5 w-3.5" />
            </span>
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
              Done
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
          <h3 className="text-base font-bold text-foreground">Quick Actions</h3>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Link href={`/${locale}/delivery/scan`} className="group">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <QrCode className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">Scan Package</span>
            </div>
          </Link>
          <Link href={`/${locale}/delivery/orders`} className="group relative">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Package className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">Find Orders</span>
            </div>
          </Link>
          <Link href={`/${locale}/delivery/assigned`} className="group">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <ClipboardList className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">My List</span>
            </div>
          </Link>
          <Link href={`/${locale}/delivery/history`} className="group">
            <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border bg-card p-5 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
              <div className="rounded-full bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <History className="h-6 w-6" />
              </div>
              <span className="text-sm font-medium">History</span>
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
                Pending Requests
              </h3>
              <Badge className="bg-amber-500 hover:bg-amber-500 text-xs">
                {pendingRequests.length}
              </Badge>
            </div>
            <Link
              href={`/${locale}/delivery/orders`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-900/10 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
                <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {pendingRequests.length} request
                  {pendingRequests.length > 1 ? "s" : ""} awaiting approval
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {pendingRequests[0]?.internalDelivery?.order?.orderNumber}
                  {pendingRequests.length > 1 &&
                    ` and ${pendingRequests.length - 1} more`}
                </p>
              </div>
              <Button size="sm" variant="outline" asChild className="shrink-0">
                <Link href={`/${locale}/delivery/orders`}>Track</Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Active Deliveries */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground">
            Active Deliveries
          </h3>
          {activeDeliveries.length > 0 && (
            <Link
              href={`/${locale}/delivery/assigned`}
              className="text-xs font-semibold text-primary hover:underline"
            >
              View All
            </Link>
          )}
        </div>

        {activeDeliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 py-10 text-center">
            <div className="rounded-full bg-muted p-3">
              <Package className="h-6 w-6 text-muted-foreground/50" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              No active deliveries
            </p>
            <p className="max-w-[200px] text-xs text-muted-foreground mt-1">
              Start your shift or check available orders to get started.
            </p>
            <Button size="sm" variant="outline" className="mt-4" asChild>
              <Link href={`/${locale}/delivery/available`}>
                Check Available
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
                        {delivery.status.replace("_", " ")}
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
                      Customer
                    </span>
                    <span className="text-xs font-semibold">
                      {delivery.recipientName || "Guest"}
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
