import { Badge } from "@/components/ui/badge"

type StatusLabels = Partial<Record<string, string>>

interface OrderStatusBadgeProps {
  status: string
  labels?: StatusLabels
  fallbackLabel?: string
}

const DEFAULT_LABELS: StatusLabels = {
  NOT_CONFIRMED: "Not Confirmed",
  FORCE_CONFIRMED: "Force Confirmed",
  CONFIRMED: "Confirmed",
}

export function OrderStatusBadge({
  status,
  labels,
  fallbackLabel,
}: OrderStatusBadgeProps) {
  const statusConfig = {
    NOT_CONFIRMED: { color: "bg-yellow-100 text-yellow-800" },
    FORCE_CONFIRMED: { color: "bg-amber-100 text-amber-800" },
    CONFIRMED: { color: "bg-green-100 text-green-800" },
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
