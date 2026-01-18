import type { LocaleType } from "@/types"
import type { InternalDeliveryStatus } from "@prisma/client"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"

interface DeliveryStatusBadgeProps {
  status: InternalDeliveryStatus | string
  locale?: LocaleType
  className?: string
  subtle?: boolean
}

export function DeliveryStatusBadge({
  status,
  locale = "en",
  className,
  subtle = false,
}: DeliveryStatusBadgeProps) {
  const normalizedStatus = status as InternalDeliveryStatus
  const config = DELIVERY_STATUS_CONFIG[normalizedStatus]
  const label = config
    ? locale?.startsWith("fr")
      ? config.nameFr
      : config.name
    : status

  const paletteClasses = config
    ? subtle
      ? config.textColor
      : `${config.bgColor} ${config.textColor}`
    : "bg-muted text-muted-foreground"

  return (
    <Badge
      variant="secondary"
      className={cn(
        "border-0 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-tight",
        paletteClasses,
        subtle && "bg-transparent",
        className
      )}
    >
      {label}
    </Badge>
  )
}
