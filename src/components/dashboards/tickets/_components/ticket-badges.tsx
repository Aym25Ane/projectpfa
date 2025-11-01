import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"

interface TicketStatusBadgeProps {
  status: string
  className?: string
  labels?: Partial<Record<string, string>>
}

export function TicketStatusBadge({
  status,
  className,
  labels,
}: TicketStatusBadgeProps) {
  const getStatusConfig = (status: string) => {
    switch (status) {
      case "OPEN":
        return {
          label: labels?.OPEN ?? "Open",
          variant: "default" as const,
          className: "bg-blue-500 hover:bg-blue-600 text-white",
        }
      case "IN_PROGRESS":
        return {
          label: labels?.IN_PROGRESS ?? "In Progress",
          variant: "secondary" as const,
          className: "bg-yellow-500 hover:bg-yellow-600 text-white",
        }
      case "WAITING_FOR_USER":
        return {
          label: labels?.WAITING_FOR_USER ?? "Waiting for User",
          variant: "secondary" as const,
          className: "bg-orange-500 hover:bg-orange-600 text-white",
        }
      case "RESOLVED":
        return {
          label: labels?.RESOLVED ?? "Resolved",
          variant: "secondary" as const,
          className: "bg-green-500 hover:bg-green-600 text-white",
        }
      case "CLOSED":
        return {
          label: labels?.CLOSED ?? "Closed",
          variant: "secondary" as const,
          className: "bg-gray-500 hover:bg-gray-600 text-white",
        }
      default:
        return {
          label: labels?.[status] ?? status,
          variant: "outline" as const,
          className: "",
        }
    }
  }

  const config = getStatusConfig(status)

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {config.label}
    </Badge>
  )
}

interface TicketPriorityBadgeProps {
  priority: string
  className?: string
  labels?: Partial<Record<string, string>>
}

export function TicketPriorityBadge({
  priority,
  className,
  labels,
}: TicketPriorityBadgeProps) {
  const getPriorityConfig = (priority: string) => {
    switch (priority) {
      case "LOW":
        return {
          label: labels?.LOW ?? "Low",
          variant: "outline" as const,
          className: "border-gray-300 text-gray-600",
        }
      case "MEDIUM":
        return {
          label: labels?.MEDIUM ?? "Medium",
          variant: "secondary" as const,
          className: "bg-blue-100 text-blue-800 border-blue-200",
        }
      case "HIGH":
        return {
          label: labels?.HIGH ?? "High",
          variant: "secondary" as const,
          className: "bg-orange-100 text-orange-800 border-orange-200",
        }
      case "CRITICAL":
        return {
          label: labels?.CRITICAL ?? "Critical",
          variant: "destructive" as const,
          className: "bg-red-500 hover:bg-red-600 text-white animate-pulse",
        }
      default:
        return {
          label: labels?.[priority] ?? priority,
          variant: "outline" as const,
          className: "",
        }
    }
  }

  const config = getPriorityConfig(priority)

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {config.label}
    </Badge>
  )
}

interface TicketCategoryBadgeProps {
  category: string
  className?: string
  labels?: Partial<Record<string, string>>
}

export function TicketCategoryBadge({
  category,
  className,
  labels,
}: TicketCategoryBadgeProps) {
  const getCategoryConfig = (category: string) => {
    switch (category) {
      case "TECHNICAL":
        return {
          label: labels?.TECHNICAL ?? "Technical",
          className: "bg-purple-100 text-purple-800 border-purple-200",
        }
      case "BILLING":
        return {
          label: labels?.BILLING ?? "Billing",
          className: "bg-green-100 text-green-800 border-green-200",
        }
      case "GENERAL":
        return {
          label: labels?.GENERAL ?? "General",
          className: "bg-gray-100 text-gray-800 border-gray-200",
        }
      case "FEATURE_REQUEST":
        return {
          label: labels?.FEATURE_REQUEST ?? "Feature Request",
          className: "bg-indigo-100 text-indigo-800 border-indigo-200",
        }
      case "BUG_REPORT":
        return {
          label: labels?.BUG_REPORT ?? "Bug Report",
          className: "bg-red-100 text-red-800 border-red-200",
        }
      case "ACCOUNT_ISSUE":
        return {
          label: labels?.ACCOUNT_ISSUE ?? "Account Issue",
          className: "bg-yellow-100 text-yellow-800 border-yellow-200",
        }
      default:
        return {
          label: labels?.[category] ?? category,
          className: "bg-gray-100 text-gray-800 border-gray-200",
        }
    }
  }

  const config = getCategoryConfig(category)

  return (
    <Badge variant="outline" className={cn(config.className, className)}>
      {config.label}
    </Badge>
  )
}
