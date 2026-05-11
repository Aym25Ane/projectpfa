"use client"

import type { InternalDeliveryStatus } from "@prisma/client"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { cn } from "@/lib/utils"
import { getLocalizedDeliveryStatusLabel } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import { useDashboardDeliveryI18n } from "@/components/delivery/dashboard-delivery-i18n-provider"

import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface DeliveryStatusBadgeProps {
  status: InternalDeliveryStatus
  showTooltip?: boolean
  size?: "sm" | "md" | "lg"
  className?: string
}

export function DeliveryStatusBadge({
  status,
  showTooltip = true,
  size = "md",
  className,
}: DeliveryStatusBadgeProps) {
  const { locale, dictionary } = useDashboardDeliveryI18n()
  const config = DELIVERY_STATUS_CONFIG[status]
  const localizedLabel = getLocalizedDeliveryStatusLabel(
    status,
    locale,
    dictionary
  )

  if (!config) {
    return (
      <Badge variant="outline" className={cn("text-sm", className)}>
        {localizedLabel}
      </Badge>
    )
  }

  const sizeClasses = {
    sm: "text-xs px-1.5 py-0.5",
    md: "text-sm px-2 py-0.5",
    lg: "text-base px-3 py-1",
  }

  const badge = (
    <Badge
      variant="outline"
      className={cn(
        "border-0 font-medium",
        sizeClasses[size],
        config.bgColor,
        config.textColor,
        "dark:bg-opacity-30",
        className
      )}
    >
      {localizedLabel}
    </Badge>
  )

  if (!showTooltip) {
    return badge
  }

  return (
    <TooltipProvider>
      <Tooltip delayDuration={300}>
        <TooltipTrigger asChild>{badge}</TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs text-sm">{localizedLabel}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
