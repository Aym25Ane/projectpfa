import { CheckCircle, Circle } from "lucide-react"

import type { LocaleType } from "@/types"

import { formatDate } from "@/lib/format"

type TimelineStepDictionary = {
  label?: string
  description?: string
}

type OrderTimelineDictionary = {
  steps?: Partial<Record<string, TimelineStepDictionary>>
}

interface OrderTimelineProps {
  order: {
    status: string
    createdAt: Date
    updatedAt: Date
  }
  dictionary?: OrderTimelineDictionary
  locale?: LocaleType | string
}

const DEFAULT_STEPS: Record<string, TimelineStepDictionary> = {
  NOT_CONFIRMED: {
    label: "Order Placed",
    description: "Order has been placed and is awaiting confirmation",
  },
  FORCE_CONFIRMED: {
    label: "Force Confirmed",
    description:
      "Order has been flagged by risk policy and awaits manual confirmation",
  },
  CONFIRMED: {
    label: "Order Confirmed",
    description: "Order has been confirmed and inventory has been updated",
  },
}

export function OrderTimeline({
  order,
  dictionary,
  locale,
}: OrderTimelineProps) {
  const timelineSteps = [
    {
      key: "NOT_CONFIRMED",
      icon: Circle,
      date: order.createdAt,
    },
    {
      key: "FORCE_CONFIRMED",
      icon: CheckCircle,
      date: order.status === "FORCE_CONFIRMED" ? order.updatedAt : null,
    },
    {
      key: "CONFIRMED",
      icon: CheckCircle,
      date: order.status === "CONFIRMED" ? order.updatedAt : null,
    },
  ]

  const getStepStatus = (stepKey: string) => {
    const statusOrder = ["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED"]
    const currentIndex = statusOrder.indexOf(order.status)
    const stepIndex = statusOrder.indexOf(stepKey)

    if (stepIndex <= currentIndex) {
      return "completed"
    } else {
      return "pending"
    }
  }

  return (
    <div className="space-y-6">
      {timelineSteps.map((step, index) => {
        const status = getStepStatus(step.key)
        const Icon = step.icon
        const isLast = index === timelineSteps.length - 1

        return (
          <div key={step.key} className="flex items-start gap-4">
            <div className="flex flex-col items-center">
              <div
                className={`
                  flex items-center justify-center w-8 h-8 rounded-full
                  ${
                    status === "completed"
                      ? "bg-green-100 text-green-600"
                      : "bg-gray-100 text-gray-400"
                  }
                `}
              >
                <Icon className="w-4 h-4" />
              </div>
              {!isLast && (
                <div
                  className={`
                    w-px h-12 mt-2
                    ${status === "completed" ? "bg-green-200" : "bg-gray-200"}
                  `}
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h4
                  className={`
                  font-medium
                  ${status === "completed" ? "text-green-900" : "text-gray-500"}
                `}
                >
                  {dictionary?.steps?.[step.key]?.label ??
                    DEFAULT_STEPS[step.key]?.label ??
                    step.key}
                </h4>
                {step.date && (
                  <span className="text-xs text-muted-foreground">
                    {formatDate(step.date, undefined, locale)}
                  </span>
                )}
              </div>
              <p
                className={`
                text-sm mt-1
                ${status === "completed" ? "text-green-700" : "text-gray-500"}
              `}
              >
                {dictionary?.steps?.[step.key]?.description ??
                  DEFAULT_STEPS[step.key]?.description ??
                  ""}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
