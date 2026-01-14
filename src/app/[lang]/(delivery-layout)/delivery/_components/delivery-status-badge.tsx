import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"

interface DeliveryStatusBadgeProps {
  status: string
  className?: string
}

// Map internal delivery statuses to display info
const statusConfig: Record<
  string,
  {
    label: string
    variant: "default" | "secondary" | "destructive" | "outline"
    className?: string
  }
> = {
  // Initial stages
  NEW_PARCEL: {
    label: "New",
    variant: "secondary",
  },
  WAITING_PICKUP: {
    label: "Waiting Pickup",
    variant: "secondary",
  },
  PRE_PICKED_UP: {
    label: "Pre-Pickup",
    variant: "secondary",
  },
  PICKED_UP: {
    label: "Picked Up",
    variant: "default",
    className: "bg-blue-500 hover:bg-blue-600",
  },

  // In transit
  SENT: {
    label: "Sent",
    variant: "default",
    className: "bg-blue-500 hover:bg-blue-600",
  },
  DISTRIBUTION: {
    label: "Out for Delivery",
    variant: "default",
    className: "bg-orange-500 hover:bg-orange-600",
  },
  IN_PROGRESS: {
    label: "In Progress",
    variant: "default",
    className: "bg-orange-500 hover:bg-orange-600",
  },

  // Communication issues
  NO_ANSWER: {
    label: "No Answer",
    variant: "outline",
    className: "border-yellow-500 text-yellow-600",
  },
  NO_ANSWER_DAY_2: {
    label: "No Answer (Day 2)",
    variant: "outline",
    className: "border-yellow-500 text-yellow-600",
  },
  NO_ANSWER_DAY_3: {
    label: "No Answer (Day 3)",
    variant: "outline",
    className: "border-red-500 text-red-600",
  },
  UNREACHABLE: {
    label: "Unreachable",
    variant: "outline",
    className: "border-red-500 text-red-600",
  },
  PHONE_NUMBER_ERROR: {
    label: "Wrong Phone",
    variant: "destructive",
  },
  NO_ADDRESS: {
    label: "No Address",
    variant: "destructive",
  },

  // Postponed
  POSTPONED: {
    label: "Postponed",
    variant: "outline",
    className: "border-purple-500 text-purple-600",
  },
  SCHEDULED: {
    label: "Scheduled",
    variant: "outline",
    className: "border-blue-500 text-blue-600",
  },
  SCHEDULED_TODAY: {
    label: "Scheduled Today",
    variant: "default",
    className: "bg-blue-500 hover:bg-blue-600",
  },

  // Terminal - Success
  DELIVERED: {
    label: "Delivered",
    variant: "default",
    className: "bg-green-500 hover:bg-green-600",
  },

  // Terminal - Failure
  RETURNED: {
    label: "Returned",
    variant: "destructive",
  },
  CANCELLED: {
    label: "Cancelled",
    variant: "destructive",
  },
  REFUSED: {
    label: "Refused",
    variant: "destructive",
  },
  DAMAGED: {
    label: "Damaged",
    variant: "destructive",
  },
}

export function DeliveryStatusBadge({
  status,
  className,
}: DeliveryStatusBadgeProps) {
  const config = statusConfig[status] ?? {
    label: status,
    variant: "secondary" as const,
  }

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {config.label}
    </Badge>
  )
}
