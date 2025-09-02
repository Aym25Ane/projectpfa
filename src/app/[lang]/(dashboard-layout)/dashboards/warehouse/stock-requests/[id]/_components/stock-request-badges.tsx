import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface StockRequestStatusBadgeProps {
  status: string
  className?: string
}

export function StockRequestStatusBadge({ status, className }: StockRequestStatusBadgeProps) {
  const statusConfig = {
    PENDING: {
      label: "Pending",
      variant: "secondary" as const,
      className: "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
    },
    REVIEWING: {
      label: "Under Review",
      variant: "secondary" as const,
      className: "bg-blue-100 text-blue-800 hover:bg-blue-200",
    },
    APPROVED: {
      label: "Approved",
      variant: "default" as const,
      className: "bg-green-100 text-green-800 hover:bg-green-200",
    },
    PARTIALLY_APPROVED: {
      label: "Partially Approved",
      variant: "secondary" as const,
      className: "bg-orange-100 text-orange-800 hover:bg-orange-200",
    },
    REJECTED: {
      label: "Rejected",
      variant: "destructive" as const,
      className: "bg-red-100 text-red-800 hover:bg-red-200",
    },
    FULFILLING: {
      label: "Fulfilling",
      variant: "secondary" as const,
      className: "bg-purple-100 text-purple-800 hover:bg-purple-200",
    },
    COMPLETED: {
      label: "Completed",
      variant: "default" as const,
      className: "bg-green-100 text-green-800 hover:bg-green-200",
    },
    CANCELLED: {
      label: "Cancelled",
      variant: "secondary" as const,
      className: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    },
  }

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING

  return (
    <Badge 
      variant={config.variant}
      className={cn(config.className, className)}
    >
      {config.label}
    </Badge>
  )
}

interface StockRequestPriorityBadgeProps {
  priority: string
  className?: string
}

export function StockRequestPriorityBadge({ priority, className }: StockRequestPriorityBadgeProps) {
  const priorityConfig = {
    LOW: {
      label: "Low",
      className: "bg-gray-100 text-gray-800 hover:bg-gray-200",
    },
    NORMAL: {
      label: "Normal",
      className: "bg-blue-100 text-blue-800 hover:bg-blue-200",
    },
    HIGH: {
      label: "High",
      className: "bg-orange-100 text-orange-800 hover:bg-orange-200",
    },
    URGENT: {
      label: "Urgent",
      className: "bg-red-100 text-red-800 hover:bg-red-200",
    },
  }

  const config = priorityConfig[priority as keyof typeof priorityConfig] || priorityConfig.NORMAL

  return (
    <Badge 
      variant="outline"
      className={cn(config.className, className)}
    >
      {config.label}
    </Badge>
  )
}
