import { Badge } from "@/components/ui/badge"

type PaymentStatusLabels = Partial<Record<string, string>>

interface PaymentStatusBadgeProps {
  status: string
  labels?: PaymentStatusLabels
  fallbackLabel?: string
}

const DEFAULT_LABELS: PaymentStatusLabels = {
  UNPAID: "Unpaid",
  PAID: "Paid",
  REFUNDED: "Refunded",
}

export function PaymentStatusBadge({
  status,
  labels,
  fallbackLabel,
}: PaymentStatusBadgeProps) {
  const statusConfig = {
    UNPAID: { color: "bg-red-100 text-red-800" },
    PAID: { color: "bg-green-100 text-green-800" },
    REFUNDED: { color: "bg-orange-100 text-orange-800" },
  }

  const config = statusConfig[status as keyof typeof statusConfig] || {
    color: "bg-gray-100 text-gray-800",
  }

  const resolvedLabel =
    labels?.[status] ?? DEFAULT_LABELS[status] ?? fallbackLabel ?? status

  return (
    <Badge variant="outline" className={config.color}>
      {resolvedLabel}
    </Badge>
  )
}
