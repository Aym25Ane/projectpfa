import { formatDate } from "@/lib/format"
import { CheckCircle, Clock, User, AlertTriangle, Package, Truck } from "lucide-react"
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
  stockRequest: {
    id: string
    status: string
    createdAt: Date
    reviewedAt?: Date | null
    approvedAt?: Date | null
    fulfilledAt?: Date | null
    updatedAt: Date
  }
}

export function StockRequestTimeline({ stockRequest }: StockRequestTimelineProps) {
  const getTimelineEvents = (): TimelineEvent[] => {
    const events: TimelineEvent[] = []

    // Request created
    events.push({
      event: "REQUEST_CREATED",
      title: "Request Created",
      description: "Stock request was created and submitted for review",
      timestamp: stockRequest.createdAt,
      user: "System",
      status: "PENDING",
    })

    // Request reviewed
    if (stockRequest.reviewedAt) {
      events.push({
        event: "REQUEST_REVIEWED",
        title: "Request Reviewed",
        description: "Request has been reviewed by admin",
        timestamp: stockRequest.reviewedAt,
        user: "Admin",
        status: "REVIEWING",
      })
    }

    // Request approved
    if (stockRequest.approvedAt) {
      events.push({
        event: "REQUEST_APPROVED",
        title: "Request Approved",
        description: "Request has been approved and ready for fulfillment",
        timestamp: stockRequest.approvedAt,
        user: "Admin",
        status: "APPROVED",
      })
    }

    // Request fulfilled
    if (stockRequest.fulfilledAt) {
      events.push({
        event: "REQUEST_FULFILLED",
        title: "Request Fulfilled",
        description: "Request has been completed and items transferred",
        timestamp: stockRequest.fulfilledAt,
        user: "Admin",
        status: "COMPLETED",
      })
    }

    // Add current status if it's different from the last event
    const lastEvent = events[events.length - 1]
    if (lastEvent.status !== stockRequest.status) {
      let title = `Status Updated`
      let description = `Request status changed to ${stockRequest.status.toLowerCase()}`
      
      if (stockRequest.status === 'REJECTED') {
        title = "Request Rejected"
        description = "Request has been rejected"
      } else if (stockRequest.status === 'CANCELLED') {
        title = "Request Cancelled"
        description = "Request has been cancelled"
      }

      events.push({
        event: "STATUS_CHANGED",
        title,
        description,
        timestamp: stockRequest.updatedAt,
        user: "System",
        status: stockRequest.status,
      })
    }

    return events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
  }

  const getEventIcon = (event: TimelineEvent, isCompleted: boolean, isCurrent: boolean) => {
    const iconClass = cn(
      "h-4 w-4",
      isCompleted ? "text-green-600" : 
      isCurrent ? "text-blue-600" : 
      "text-gray-400"
    )

    switch (event.event) {
      case "REQUEST_CREATED":
        return <Package className={iconClass} />
      case "REQUEST_REVIEWED":
        return <User className={iconClass} />
      case "REQUEST_APPROVED":
        return <CheckCircle className={iconClass} />
      case "REQUEST_FULFILLED":
        return <Truck className={iconClass} />
      case "STATUS_CHANGED":
        return event.status === 'REJECTED' ? 
          <AlertTriangle className={cn(iconClass, "text-red-600")} /> :
          <Clock className={iconClass} />
      default:
        return <Clock className={iconClass} />
    }
  }

  const events = getTimelineEvents()
  const currentStatusIndex = events.findIndex(event => event.status === stockRequest.status)

  return (
    <div className="space-y-6">
      {events.map((event, index) => {
        const isCompleted = index < currentStatusIndex || (index === currentStatusIndex && stockRequest.status === 'COMPLETED')
        const isCurrent = index === currentStatusIndex

        return (
          <div key={`${event.event}-${new Date(event.timestamp).getTime()}`} className="flex gap-4">
            {/* Timeline Icon */}
            <div className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border-2",
              isCompleted ? "border-green-600 bg-green-50" :
              isCurrent ? "border-blue-600 bg-blue-50" :
              "border-gray-300 bg-gray-50"
            )}>
              {getEventIcon(event, isCompleted, isCurrent)}
            </div>

            {/* Timeline Content */}
            <div className="flex-1 pb-6">
              <div className="flex items-center justify-between">
                <h4 className={cn(
                  "font-medium",
                  isCompleted ? "text-green-900" :
                  isCurrent ? "text-blue-900" :
                  "text-gray-600"
                )}>
                  {event.title}
                </h4>
                <time className="text-xs text-muted-foreground">
                  {formatDate(event.timestamp)}
                </time>
              </div>
              
              <p className={cn(
                "mt-1 text-sm",
                isCompleted ? "text-green-700" :
                isCurrent ? "text-blue-700" :
                "text-gray-500"
              )}>
                {event.description}
              </p>

              {event.user !== "System" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  By {event.user}
                </p>
              )}
            </div>

            {/* Timeline Line */}
            {index < events.length - 1 && (
              <div className={cn(
                "absolute left-4 mt-8 w-0.5 h-6",
                isCompleted ? "bg-green-300" : "bg-gray-300"
              )} />
            )}
          </div>
        )
      })}
    </div>
  )
}
