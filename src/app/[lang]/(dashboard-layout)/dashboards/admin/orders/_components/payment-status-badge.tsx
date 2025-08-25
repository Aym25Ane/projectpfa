import { Badge } from "@/components/ui/badge"

interface PaymentStatusBadgeProps {
  status: string
}

export function PaymentStatusBadge({ status }: PaymentStatusBadgeProps) {
  const statusConfig = {
    UNPAID: { color: "bg-red-100 text-red-800", label: "Unpaid" },
    PAID: { color: "bg-green-100 text-green-800", label: "Paid" },
    REFUNDED: { color: "bg-orange-100 text-orange-800", label: "Refunded" },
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
