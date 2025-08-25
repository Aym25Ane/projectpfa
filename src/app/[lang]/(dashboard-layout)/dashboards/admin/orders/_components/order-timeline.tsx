import { formatDate } from "@/lib/format"
import { CheckCircle, Circle, Package, Truck, MapPin } from "lucide-react"

interface OrderTimelineProps {
  order: {
    status: string
    createdAt: Date
    updatedAt: Date
  }
}

export function OrderTimeline({ order }: OrderTimelineProps) {
  const timelineSteps = [
    {
      key: "PENDING",
      label: "Order Placed",
      description: "Order has been placed and is pending confirmation",
      icon: Circle,
      date: order.createdAt,
    },
    {
      key: "CONFIRMED",
      label: "Order Confirmed",
      description: "Order has been confirmed and is being prepared",
      icon: CheckCircle,
      date: order.status === "CONFIRMED" || 
            order.status === "PROCESSING" || 
            order.status === "SHIPPED" || 
            order.status === "DELIVERED" ? order.updatedAt : null,
    },
    {
      key: "PROCESSING",
      label: "Processing",
      description: "Order is being processed and prepared for shipment",
      icon: Package,
      date: order.status === "PROCESSING" || 
            order.status === "SHIPPED" || 
            order.status === "DELIVERED" ? order.updatedAt : null,
    },
    {
      key: "SHIPPED",
      label: "Shipped",
      description: "Order has been shipped and is on its way",
      icon: Truck,
      date: order.status === "SHIPPED" || 
            order.status === "DELIVERED" ? order.updatedAt : null,
    },
    {
      key: "DELIVERED",
      label: "Delivered",
      description: "Order has been delivered successfully",
      icon: MapPin,
      date: order.status === "DELIVERED" ? order.updatedAt : null,
    },
  ]

  const getStepStatus = (stepKey: string) => {
    const statusOrder = ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"]
    const currentIndex = statusOrder.indexOf(order.status)
    const stepIndex = statusOrder.indexOf(stepKey)

    if (order.status === "CANCELLED") {
      return stepKey === "PENDING" ? "completed" : "cancelled"
    }

    if (stepIndex <= currentIndex) {
      return "completed"
    } else {
      return "pending"
    }
  }

  return (
    <div className="space-y-6">
      {timelineSteps.map((step, index) => {
        const status = getStepStatus(step.key)
        const Icon = step.icon
        const isLast = index === timelineSteps.length - 1

        return (
          <div key={step.key} className="flex items-start gap-4">
            <div className="flex flex-col items-center">
              <div
                className={`
                  flex items-center justify-center w-8 h-8 rounded-full
                  ${status === "completed" 
                    ? "bg-green-100 text-green-600" 
                    : status === "cancelled"
                    ? "bg-red-100 text-red-600"
                    : "bg-gray-100 text-gray-400"
                  }
                `}
              >
                <Icon className="w-4 h-4" />
              </div>
              {!isLast && (
                <div
                  className={`
                    w-px h-12 mt-2
                    ${status === "completed" ? "bg-green-200" : "bg-gray-200"}
                  `}
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h4 className={`
                  font-medium
                  ${status === "completed" 
                    ? "text-green-900" 
                    : status === "cancelled"
                    ? "text-red-900"
                    : "text-gray-500"
                  }
                `}>
                  {step.label}
                </h4>
                {step.date && (
                  <span className="text-xs text-muted-foreground">
                    {formatDate(step.date)}
                  </span>
                )}
              </div>
              <p className={`
                text-sm mt-1
                ${status === "completed" 
                  ? "text-green-700" 
                  : status === "cancelled"
                  ? "text-red-700"
                  : "text-gray-500"
                }
              `}>
                {step.description}
              </p>
            </div>
          </div>
        )
      })}

      {order.status === "CANCELLED" && (
        <div className="flex items-start gap-4">
          <div className="flex flex-col items-center">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-red-100 text-red-600">
              <Circle className="w-4 h-4" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-red-900">Order Cancelled</h4>
              <span className="text-xs text-muted-foreground">
                {formatDate(order.updatedAt)}
              </span>
            </div>
            <p className="text-sm mt-1 text-red-700">
              This order has been cancelled
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
