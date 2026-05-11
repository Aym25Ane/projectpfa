"use client"

import type {
  DeliveryStatusSource,
  InternalDeliveryStatus,
} from "@prisma/client"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"
import { formatRelativeTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { getLocalizedDeliveryStatusLabel } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import { useDashboardDeliveryI18n } from "@/components/delivery/dashboard-delivery-i18n-provider"

interface StatusHistoryItem {
  id: string
  createdAt: Date
  previousInternalStatus: InternalDeliveryStatus | null
  newInternalStatus: InternalDeliveryStatus
  source: DeliveryStatusSource
  notes: string | null
  changedBy: {
    id: string
    firstName: string | null
    lastName: string | null
  } | null
  externalStatus: { code: string; name: string } | null
}

interface StatusTimelineProps {
  history: StatusHistoryItem[]
  copy?: {
    empty: string
    from: string
    external: string
    by: string
    sources?: Partial<Record<DeliveryStatusSource, string>>
  }
}

export function StatusTimeline({ history, copy }: StatusTimelineProps) {
  const { locale, dictionary } = useDashboardDeliveryI18n()

  if (history.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-8">
        {copy?.empty ?? "No status history available"}
      </p>
    )
  }

  return (
    <div className="relative space-y-0">
      {/* Vertical line */}
      <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-border" />

      {history.map((item, index) => {
        const config = DELIVERY_STATUS_CONFIG[item.newInternalStatus]
        const isFirst = index === 0

        return (
          <div key={item.id} className="relative flex gap-4 pb-6 last:pb-0">
            {/* Status dot */}
            <div
              className={cn(
                "relative z-10 mt-1 h-6 w-6 rounded-full border-2 flex items-center justify-center",
                isFirst
                  ? "border-primary bg-primary"
                  : "border-border bg-background"
              )}
            >
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor: isFirst
                    ? "#fff"
                    : (config?.color ?? "#9ca3af"),
                }}
              />
            </div>

            {/* Content */}
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={cn("font-medium", isFirst && "text-primary")}>
                  {getLocalizedDeliveryStatusLabel(
                    item.newInternalStatus,
                    locale,
                    dictionary
                  )}
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>

              {item.previousInternalStatus && (
                <p className="text-sm text-muted-foreground">
                  {copy?.from ?? "From"}:{" "}
                  {getLocalizedDeliveryStatusLabel(
                    item.previousInternalStatus,
                    locale,
                    dictionary
                  )}
                </p>
              )}

              {item.externalStatus && (
                <p className="text-sm text-muted-foreground">
                  {copy?.external ?? "External"}: {item.externalStatus.name} (
                  {item.externalStatus.code})
                </p>
              )}

              {item.notes && (
                <p className="text-sm text-muted-foreground italic">
                  &ldquo;{item.notes}&rdquo;
                </p>
              )}

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="capitalize">
                  {copy?.sources?.[item.source] ??
                    item.source.toLowerCase().replace("_", " ")}
                </span>
                {item.changedBy && (
                  <>
                    <span>•</span>
                    <span>
                      {copy?.by ?? "by"} {item.changedBy.firstName}{" "}
                      {item.changedBy.lastName}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
