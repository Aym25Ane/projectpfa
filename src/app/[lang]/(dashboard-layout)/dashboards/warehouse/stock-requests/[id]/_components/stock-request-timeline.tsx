import {
  AlertTriangle,
  Ban,
  CheckCircle,
  Clock,
  Package,
  Truck,
  User,
  XCircle,
} from "lucide-react"

import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

interface TimelineEvent {
  event: string
  title: string
  description: string
  timestamp: Date | string
  user: string
  status: string
}

interface StockRequestTimelineProps {
  timeline: TimelineEvent[]
}

export function StockRequestTimeline({ timeline }: StockRequestTimelineProps) {
  const getEventIcon = (
    event: TimelineEvent,
    isCompleted: boolean,
    isCurrent: boolean
  ) => {
    const iconClass = cn(
      "h-4 w-4",
      isCompleted
        ? "text-green-600"
        : isCurrent
          ? "text-blue-600"
          : "text-gray-400"
    )

    switch (event.event) {
      case "REQUEST_CREATED":
        return <Package className={iconClass} />
      case "REQUEST_REVIEWED":
        return <User className={iconClass} />
      case "REQUEST_APPROVED":
        return (
          <CheckCircle
            className={cn(
              iconClass,
              isCompleted || isCurrent ? "text-green-600" : ""
            )}
          />
        )
      case "FULFILLMENT_STARTED":
        return (
          <Truck className={cn(iconClass, isCurrent ? "text-blue-600" : "")} />
        )
      case "REQUEST_COMPLETED":
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case "REQUEST_REJECTED":
        return <XCircle className="h-4 w-4 text-red-600" />
      case "REQUEST_CANCELLED":
        return <Ban className="h-4 w-4 text-gray-500" />
      case "STATUS_CHANGED":
        return event.status === "REJECTED" ? (
          <AlertTriangle className={cn(iconClass, "text-red-600")} />
        ) : (
          <Clock className={iconClass} />
        )
      default:
        return <Clock className={iconClass} />
    }
  }

  // Find the current status - use the last event in the timeline
  const currentStatus =
    timeline.length > 0 ? timeline[timeline.length - 1].status : ""
  const currentStatusIndex = timeline.length - 1 // Last event is always current

  return (
    <div className="space-y-6">
      {timeline.map((event, index) => {
        const isCompleted =
          index < currentStatusIndex ||
          (index === currentStatusIndex && currentStatus === "COMPLETED")
        const isCurrent = index === currentStatusIndex

        return (
          <div
            key={`${event.event}-${new Date(event.timestamp).getTime()}`}
            className="flex gap-4"
          >
            {/* Timeline Icon */}
            <div
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border-2",
                isCompleted
                  ? "border-green-600 bg-green-50"
                  : isCurrent
                    ? "border-blue-600 bg-blue-50"
                    : "border-gray-300 bg-gray-50"
              )}
            >
              {getEventIcon(event, isCompleted, isCurrent)}
            </div>

            {/* Timeline Content */}
            <div className="flex-1 pb-6">
              <div className="flex items-center justify-between">
                <h4
                  className={cn(
                    "font-medium",
                    isCompleted
                      ? "text-green-900"
                      : isCurrent
                        ? "text-blue-900"
                        : "text-gray-600"
                  )}
                >
                  {event.title}
                </h4>
                <time className="text-xs text-muted-foreground">
                  {formatDate(event.timestamp)}
                </time>
              </div>

              <p
                className={cn(
                  "mt-1 text-sm",
                  isCompleted
                    ? "text-green-700"
                    : isCurrent
                      ? "text-blue-700"
                      : "text-gray-500"
                )}
              >
                {event.description}
              </p>

              {event.user !== "System" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  By {event.user}
                </p>
              )}
            </div>

            {/* Timeline Line */}
            {index < timeline.length - 1 && (
              <div
                className={cn(
                  "absolute left-4 mt-8 w-0.5 h-6",
                  isCompleted ? "bg-green-300" : "bg-gray-300"
                )}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
