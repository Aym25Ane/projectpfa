"use client"

import type { LocaleType } from "@/types"
import type { InternalDeliveryStatus } from "@prisma/client"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { useDeliveryDictionary } from "./delivery-i18n-provider"
import { getLocalizedDeliveryStatusLabel } from "../_lib/delivery-i18n"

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
  const dictionary = useDeliveryDictionary()
  const normalizedStatus = status as InternalDeliveryStatus
  const config = DELIVERY_STATUS_CONFIG[normalizedStatus]
  const label = getLocalizedDeliveryStatusLabel(status, locale, dictionary)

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
