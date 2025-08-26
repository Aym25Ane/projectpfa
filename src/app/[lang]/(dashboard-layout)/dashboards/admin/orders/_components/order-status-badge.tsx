import { Badge } from "@/components/ui/badge"

interface OrderStatusBadgeProps {
  status: string
}

export function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  const statusConfig = {
    PENDING: { color: "bg-yellow-100 text-yellow-800", label: "Pending" },
    CONFIRMED: { color: "bg-green-100 text-green-800", label: "Confirmed" },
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
