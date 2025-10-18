"use client"

import type { StepKey } from "./types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { STEP_ORDER } from "./constants"

interface StepIndicatorProps {
  activeStep: StepKey
  selectedDashboardCount: number
  permissionCount: number
}

export function StepIndicator({
  activeStep,
  selectedDashboardCount,
  permissionCount,
}: StepIndicatorProps) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-muted/40 p-4">
      {STEP_ORDER.map((stepKey, index) => {
        const isActive = activeStep === stepKey
        const isComplete = STEP_ORDER.indexOf(activeStep) > index
        const title = stepKey === "dashboards" ? "Dashboards" : "Permissions"
        const subtitle =
          stepKey === "dashboards"
            ? "Visible workspaces"
            : "Feature-level access"
        const badgeValue =
          stepKey === "dashboards" ? selectedDashboardCount : permissionCount

        return (
          <div key={stepKey} className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border text-sm font-semibold",
                  isActive &&
                    "border-primary bg-primary text-primary-foreground",
                  isComplete &&
                    !isActive &&
                    "border-primary bg-primary/15 text-primary"
                )}
              >
                {index + 1}
              </div>
              <div className="leading-tight">
                <p className="text-sm font-medium flex items-center gap-2">
                  {title}
                  <Badge variant="outline" className="text-xs font-normal">
                    {badgeValue}
                  </Badge>
                </p>
                <p className="text-xs text-muted-foreground">{subtitle}</p>
              </div>
            </div>
            {index < STEP_ORDER.length - 1 && (
              <div className="hidden flex-1 border-t border-dashed border-border lg:block" />
            )}
          </div>
        )
      })}
    </div>
  )
}
