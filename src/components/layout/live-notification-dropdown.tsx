"use client"

import * as React from "react"
import Link from "next/link"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ExternalLink,
  Package,
  RefreshCw,
  Settings,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"

import { cn, formatDistance } from "@/lib/utils"

import { useMediaQuery } from "@/hooks/use-media-query"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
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

// Map category to icon and colors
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
      return "bg-blue-500/10 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/20"
    case "STOCK":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/20"
    default:
      return "bg-gray-500/10 text-gray-600 dark:text-gray-400 ring-1 ring-gray-500/20"
  }
}

// Storage key for read notification IDs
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

export function LiveNotificationDropdown({
  dictionary: _dictionary,
}: {
  dictionary: DictionaryType
}) {
  const { data: session } = useSession()
  const router = useRouter()
  const params = useParams()
  const pathname = usePathname()
  const lang = params.lang as string
  const isDesktop = useMediaQuery("(min-width: 768px)")

  // Determine the current dashboard path
  const getDashboardPath = () => {
    if (pathname.includes("/dashboards/warehouse")) {
      return `/${lang}/dashboards/warehouse/notifications`
    } else if (pathname.includes("/dashboards/seller")) {
      return `/${lang}/dashboards/seller/notifications`
    }
    return `/${lang}/dashboards/admin/notifications`
  }

  const notificationsPath = getDashboardPath()

  const [notifications, setNotifications] = React.useState<Notification[]>([])
  const [readIds, setReadIds] = React.useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = React.useState(false)
  const [isOpen, setIsOpen] = React.useState(false)
  const [pushEnabled, setPushEnabled] = React.useState(false)
  const [pushSupported, setPushSupported] = React.useState(false)
  const [_subscriptionRegistered, setSubscriptionRegistered] =
    React.useState(false)
  const [serviceWorkerActive, setServiceWorkerActive] = React.useState(false)
  const [filter, setFilter] = React.useState<"all" | "unread">("all")

  // Load read IDs from localStorage on mount
  React.useEffect(() => {
    setReadIds(getReadNotificationIds())
  }, [])

  // Fetch notifications from server on mount and when session changes
  React.useEffect(() => {
    const fetchNotifications = async () => {
      if (!session?.user?.id) return

      try {
        setIsLoading(true)
        const response = await fetch("/api/notifications?limit=50&offset=0")
        if (response.ok) {
          const data = await response.json()
          if (data.notifications && Array.isArray(data.notifications)) {
            const serverNotifications: Notification[] = data.notifications.map(
              (n: {
                id: string
                type?: string
                title?: string
                body?: string
                icon?: string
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
        } else {
          console.error("Failed to fetch notifications:", response.status)
        }
      } catch (error) {
        console.error("Error fetching notifications:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchNotifications()
  }, [session?.user?.id])

  // Check if push notifications are supported and service worker is active
  React.useEffect(() => {
    if (typeof window === "undefined") return

    const checkSupport = async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window
      setPushSupported(supported)

      if (supported) {
        try {
          const registration = await navigator.serviceWorker.getRegistration()
          if (registration?.active) {
            setServiceWorkerActive(true)
          } else {
            navigator.serviceWorker.ready
              .then((reg) => {
                if (reg.active) {
                  setServiceWorkerActive(true)
                }
              })
              .catch(() => {
                console.log("Service worker not available (dev mode?)")
              })
          }
        } catch (e) {
          console.log("Service worker check failed:", e)
        }
      }
    }

    checkSupport()
  }, [])

  // Check push permission status and existing subscription
  React.useEffect(() => {
    const checkPushStatus = async () => {
      if (
        !pushSupported ||
        !serviceWorkerActive ||
        typeof window === "undefined"
      )
        return

      if ("Notification" in window) {
        const granted = Notification.permission === "granted"
        setPushEnabled(granted)

        if (granted && "serviceWorker" in navigator) {
          try {
            const registration = await navigator.serviceWorker.ready
            if (!registration.active) {
              console.log("Service worker not active yet")
              return
            }
            const subscription =
              await registration.pushManager.getSubscription()
            setSubscriptionRegistered(subscription !== null)

            if (!subscription) {
              await registerPushSubscription()
            }
          } catch (e) {
            console.error("Error checking push subscription:", e)
          }
        }
      }
    }

    checkPushStatus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushSupported, serviceWorkerActive])

  // Listen for push messages from Service Worker
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_NOTIFICATION") {
        const data = event.data.payload
        const [category, eventType] = (data.type || "SYSTEM.INFO").split(".")

        const newNotification: Notification = {
          id: data.id || Date.now().toString(),
          title: data.title || "Notification",
          body: data.body || "",
          category: category || "SYSTEM",
          eventType: eventType || "INFO",
          actionUrl: data.url,
          createdAt: new Date(),
          data: data.data,
        }

        setNotifications((prev) => {
          if (prev.some((n) => n.id === newNotification.id)) {
            return prev
          }
          return [newNotification, ...prev]
        })
        toast.info(newNotification.title, {
          description: newNotification.body,
        })
      }
    }

    navigator.serviceWorker.addEventListener("message", handleMessage)
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleMessage)
    }
  }, [])

  // Request push notification permission
  const requestPushPermission = async () => {
    if (!pushSupported) {
      toast.error("Push notifications are not supported in this browser")
      return
    }

    try {
      const permission = await Notification.requestPermission()
      if (permission === "granted") {
        setPushEnabled(true)
        toast.success("Push notifications enabled!")
        await registerPushSubscription()
      } else {
        toast.error("Push notification permission denied")
      }
    } catch (error) {
      console.error("Error requesting push permission:", error)
      toast.error("Failed to enable push notifications")
    }
  }

  // Register push subscription with the notification service
  const registerPushSubscription = async () => {
    try {
      const registration = await navigator.serviceWorker.ready
      if (!registration.active) {
        console.log("Cannot subscribe: service worker not active")
        return false
      }

      const vapidResponse = await fetch("/api/notifications/vapid-key")
      if (!vapidResponse.ok) {
        console.error("Failed to get VAPID key:", await vapidResponse.text())
        return false
      }
      const { publicKey } = await vapidResponse.json()

      if (!publicKey) {
        console.error("VAPID public key is empty")
        return false
      }

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      })

      const response = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription }),
      })

      if (response.ok) {
        console.log("Push subscription registered successfully")
        setSubscriptionRegistered(true)
        return true
      } else {
        console.error("Failed to register subscription:", await response.text())
        return false
      }
    } catch (error) {
      console.error("Error registering push subscription:", error)
      return false
    }
  }

  function urlBase64ToUint8Array(base64String: string) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/")

    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
  }

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length
  const displayCount = unreadCount > 99 ? "99+" : unreadCount.toString()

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
  }

  const displayedNotifications =
    filter === "unread"
      ? notifications.filter((n) => !readIds.has(n.id))
      : notifications

  // On mobile, navigate to notifications page
  const handleBellClick = () => {
    if (!isDesktop) {
      router.push(notificationsPath)
    }
  }

  return (
    <Popover open={isDesktop ? isOpen : false} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative rounded-full"
          onClick={handleBellClick}
        >
          <Bell className="size-5" />
          <span className="sr-only">Notifications</span>
          {unreadCount > 0 && (
            <Badge
              className="absolute -top-0.5 -end-0.5 h-5 min-w-5 flex justify-center items-center px-1.5 text-xs font-semibold rounded-full border-2 border-background"
              aria-live="polite"
              aria-atomic="true"
              role="status"
              aria-label={`${unreadCount} unread notifications`}
            >
              {displayCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        className="w-[360px] p-0 rounded-xl shadow-xl border-border/50 "
        align="start"
        sideOffset={8}
      >
        {/* Header - Facebook style */}
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Notifications</h2>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full h-8 w-8"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Filter tabs - Facebook style */}
        <div className="px-4 pb-2 flex gap-2">
          <Button
            variant={filter === "all" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("all")}
            className="rounded-full h-8 px-4 text-sm font-medium"
          >
            All
          </Button>
          <Button
            variant={filter === "unread" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("unread")}
            className="rounded-full h-8 px-4 text-sm font-medium"
          >
            Unread
          </Button>
        </div>

        <Separator />

        {/* Push notification banner */}
        {!pushEnabled && pushSupported && serviceWorkerActive && (
          <div className="px-4 py-3 bg-amber-50 dark:bg-amber-950/30 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/50">
                <BellOff className="h-4 w-4 text-amber-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                  Enable push notifications
                </p>
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  Get real-time alerts
                </p>
              </div>
              <Button
                size="sm"
                onClick={requestPushPermission}
                className="h-8 px-3 text-xs shrink-0"
              >
                Enable
              </Button>
            </div>
          </div>
        )}

        {/* Notifications list */}
        <ScrollArea className="h-[70vh]">
          {isLoading ? (
            <div className="p-4 space-y-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-12 w-12 rounded-full shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[300px] text-muted-foreground px-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
                <Bell className="h-8 w-8 opacity-50" />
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
            <>
              {/* Mark all as read button */}
              {unreadCount > 0 && (
                <div className="px-4 py-2 flex items-center justify-between bg-muted/30">
                  <span className="text-xs text-muted-foreground">
                    {unreadCount} unread
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={markAllAsRead}
                    className="h-7 text-xs text-primary hover:text-primary gap-1.5"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all as read
                  </Button>
                </div>
              )}

              <ul>
                {displayedNotifications.map((notification) => {
                  const Icon = getCategoryIcon(notification.category)
                  const isRead = readIds.has(notification.id)

                  return (
                    <li key={notification.id}>
                      <Link
                        href={notification.actionUrl || "#"}
                        onClick={() => {
                          markAsRead(notification.id)
                          setIsOpen(false)
                        }}
                        className={cn(
                          "flex items-start gap-3 py-3 px-4 hover:bg-accent/80 transition-colors relative",
                          !isRead && "bg-primary/5"
                        )}
                      >
                        {/* Unread indicator */}
                        {!isRead && (
                          <div className="absolute left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-primary" />
                        )}

                        {/* Icon */}
                        <div
                          className={cn(
                            "flex h-12 w-12 shrink-0 items-center justify-center rounded-full",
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
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </ScrollArea>

        {/* Footer */}
        <Separator />
        <div className="p-2">
          <Link
            href={notificationsPath}
            onClick={() => setIsOpen(false)}
            className="flex items-center justify-center gap-2 w-full py-2 text-sm font-medium text-primary hover:bg-accent rounded-lg transition-colors"
          >
            See all notifications
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
