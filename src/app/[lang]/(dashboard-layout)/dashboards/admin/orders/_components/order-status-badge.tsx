import { Badge } from "@/components/ui/badge"

interface OrderStatusBadgeProps {
  status: string
}

export function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  const statusConfig = {
    PENDING: { color: "bg-yellow-100 text-yellow-800", label: "Pending" },
    CONFIRMED: { color: "bg-blue-100 text-blue-800", label: "Confirmed" },
    PROCESSING: { color: "bg-purple-100 text-purple-800", label: "Processing" },
    SHIPPED: { color: "bg-indigo-100 text-indigo-800", label: "Shipped" },
    DELIVERED: { color: "bg-green-100 text-green-800", label: "Delivered" },
    CANCELLED: { color: "bg-red-100 text-red-800", label: "Cancelled" },
  }

  const config = statusConfig[status as keyof typeof statusConfig] || { 
    color: "bg-gray-100 text-gray-800", 
    label: status 
  }

  return (
    <Badge variant="outline" className={config.color}>
      {config.label}
    </Badge>
  )
}
