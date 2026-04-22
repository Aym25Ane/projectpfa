"use client"

import * as React from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Package,
  RefreshCw,
} from "lucide-react"

import { cn, formatDistance } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

interface Notification {
  id: string
  title: string
  body: string
  category: string
  eventType: string
  actionUrl?: string
  createdAt: Date
  data?: Record<string, unknown>
}

function getCategoryIcon(category: string) {
  switch (category) {
    case "ORDER":
      return Package
    case "STOCK":
      return RefreshCw
    default:
      return BellRing
  }
}

function getCategoryStyles(category: string) {
  switch (category) {
    case "ORDER":
      return "bg-blue-500/10 text-blue-600 dark:text-blue-400"
    case "STOCK":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400"
    default:
      return "bg-gray-500/10 text-gray-600 dark:text-gray-400"
  }
}

const READ_NOTIFICATIONS_KEY = "nourhijab_read_notifications"

function getReadNotificationIds(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const stored = localStorage.getItem(READ_NOTIFICATIONS_KEY)
    if (stored) {
      return new Set(JSON.parse(stored))
    }
  } catch (e) {
    console.error("Error reading localStorage:", e)
  }
  return new Set()
}

function saveReadNotificationIds(ids: Set<string>) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(READ_NOTIFICATIONS_KEY, JSON.stringify([...ids]))
  } catch (e) {
    console.error("Error writing to localStorage:", e)
  }
}

export function NotificationsPageContent() {
  const { data: session } = useSession()

  const [notifications, setNotifications] = React.useState<Notification[]>([])
  const [readIds, setReadIds] = React.useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = React.useState(true)
  const [pushEnabled, setPushEnabled] = React.useState(false)
  const [filter, setFilter] = React.useState<"all" | "unread">("all")

  React.useEffect(() => {
    setReadIds(getReadNotificationIds())
  }, [])

  React.useEffect(() => {
    const fetchNotifications = async () => {
      if (!session?.user?.id) return

      try {
        setIsLoading(true)
        const response = await fetch("/api/notifications?limit=100&offset=0")
        if (response.ok) {
          const data = await response.json()
          if (data.notifications && Array.isArray(data.notifications)) {
            const serverNotifications: Notification[] = data.notifications.map(
              (n: {
                id: string
                type?: string
                title?: string
                body?: string
                url?: string
                createdAt?: string
                data?: Record<string, unknown>
              }) => {
                const [category, eventType] = (n.type || "SYSTEM.INFO").split(
                  "."
                )
                return {
                  id: n.id,
                  title: n.title || "Notification",
                  body: n.body || "",
                  category: category || "SYSTEM",
                  eventType: eventType || "INFO",
                  actionUrl: n.url,
                  createdAt: n.createdAt ? new Date(n.createdAt) : new Date(),
                  data: n.data,
                }
              }
            )
            setNotifications(serverNotifications)
          }
        }
      } catch (error) {
        console.error("Error fetching notifications:", error)
        toast.error("Failed to load notifications")
      } finally {
        setIsLoading(false)
      }
    }

    fetchNotifications()
  }, [session?.user?.id])

  React.useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushEnabled(Notification.permission === "granted")
    }
  }, [])

  const markAsRead = (id: string) => {
    setReadIds((prev) => {
      const newIds = new Set(prev)
      newIds.add(id)
      saveReadNotificationIds(newIds)
      return newIds
    })
  }

  const markAllAsRead = () => {
    setReadIds((prev) => {
      const newIds = new Set(prev)
      notifications.forEach((n) => newIds.add(n.id))
      saveReadNotificationIds(newIds)
      return newIds
    })
    toast.success("All notifications marked as read")
  }

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length
  const displayedNotifications =
    filter === "unread"
      ? notifications.filter((n) => !readIds.has(n.id))
      : notifications

  return (
    <div className="py-4">
      {/* Compact header with filters */}
      <div className="flex items-center justify-between gap-4 mb-4 px-4">
        <div className="flex items-center gap-2">
          <Button
            variant={filter === "all" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("all")}
            className="rounded-full h-9 px-4"
          >
            All
          </Button>
          <Button
            variant={filter === "unread" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("unread")}
            className="rounded-full h-9 px-4 gap-2"
          >
            Unread
            {unreadCount > 0 && (
              <Badge variant="destructive" className="h-5 px-1.5 text-xs">
                {unreadCount}
              </Badge>
            )}
          </Button>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={markAllAsRead}
            className="gap-2 text-primary"
          >
            <CheckCheck className="h-4 w-4" />
            <span className="hidden sm:inline">Mark all read</span>
          </Button>
        )}
      </div>

      {/* Push notification banner - compact */}
      {!pushEnabled && (
        <div className="mx-4 mb-4 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BellOff className="h-4 w-4 text-amber-600 shrink-0" />
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Enable push notifications for real-time alerts
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 h-8"
            onClick={async () => {
              const permission = await Notification.requestPermission()
              if (permission === "granted") {
                setPushEnabled(true)
                toast.success("Push notifications enabled!")
              }
            }}
          >
            Enable
          </Button>
        </div>
      )}

      {/* Notifications list */}
      <div className="divide-y divide-border">
        {isLoading ? (
          <div className="px-4 py-2 space-y-1">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex gap-3 py-3">
                <Skeleton className="h-11 w-11 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted mb-4">
              <Bell className="h-7 w-7 opacity-50" />
            </div>
            <p className="text-base font-medium">
              {filter === "unread"
                ? "No unread notifications"
                : "No notifications yet"}
            </p>
            <p className="text-sm mt-1 opacity-70">
              {filter === "unread"
                ? "You're all caught up!"
                : "We'll notify you when something happens"}
            </p>
          </div>
        ) : (
          displayedNotifications.map((notification) => {
            const Icon = getCategoryIcon(notification.category)
            const isRead = readIds.has(notification.id)

            return (
              <Link
                key={notification.id}
                href={notification.actionUrl || "#"}
                onClick={() => markAsRead(notification.id)}
                className={cn(
                  "flex items-start gap-3 py-3 px-4 hover:bg-accent/50 transition-colors relative",
                  !isRead && "bg-primary/5"
                )}
              >
                {/* Unread indicator */}
                {!isRead && (
                  <div className="absolute left-1 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-primary" />
                )}

                {/* Icon */}
                <div
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-full",
                    getCategoryStyles(notification.category)
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p
                    className={cn(
                      "text-sm leading-snug",
                      !isRead && "font-semibold"
                    )}
                  >
                    {notification.title}
                  </p>
                  <p className="text-sm text-muted-foreground line-clamp-2 mt-0.5 leading-snug">
                    {notification.body}
                  </p>
                  <p
                    className={cn(
                      "text-xs mt-1",
                      !isRead
                        ? "text-primary font-medium"
                        : "text-muted-foreground"
                    )}
                  >
                    {formatDistance(notification.createdAt)}
                  </p>
                </div>
              </Link>
            )
          })
        )}
      </div>
    </div>
  )
}
