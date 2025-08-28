"use client"

import * as React from "react"
import Link from "next/link"
import { Check, Package, User, FileCheck, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

interface EditOrderProgressProps {
  currentStep: number
  orderId: number
  hasChanges: boolean
}

export function EditOrderProgress({ currentStep, orderId, hasChanges }: EditOrderProgressProps) {
  const steps = [
    {
      number: 1,
      title: "Edit Products",
      description: "Modify order items",
      icon: Package,
      href: `/dashboards/admin/orders/${orderId}/edit?step=1`,
    },
    {
      number: 2,
      title: "Customer Info",
      description: "Update customer details",
      icon: User,
      href: `/dashboards/admin/orders/${orderId}/edit?step=2`,
    },
    {
      number: 3,
      title: "Review & Save",
      description: "Confirm changes",
      icon: FileCheck,
      href: `/dashboards/admin/orders/${orderId}/edit?step=3`,
    },
  ]

  return (
    <div className="w-full py-6">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const Icon = step.icon
          const isActive = currentStep === step.number
          const isCompleted = currentStep > step.number
          const isAccessible = currentStep >= step.number

          return (
            <React.Fragment key={step.number}>
              {/* Step */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  {isAccessible ? (
                    <Link
                      href={step.href}
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-full border-2 transition-colors",
                        isCompleted
                          ? "border-green-500 bg-green-500 text-white"
                          : isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground bg-background text-muted-foreground hover:border-primary hover:text-primary"
                      )}
                    >
                      {isCompleted ? (
                        <Check className="h-5 w-5" />
                      ) : (
                        <Icon className="h-5 w-5" />
                      )}
                    </Link>
                  ) : (
                    <div
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-full border-2",
                        "border-muted-foreground/30 bg-muted text-muted-foreground/50"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  )}
                  
                  {/* Changes indicator */}
                  {hasChanges && isActive && (
                    <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-amber-500 flex items-center justify-center">
                      <AlertCircle className="h-3 w-3 text-white" />
                    </div>
                  )}
                </div>
                
                <div className="mt-3 text-center">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      isActive
                        ? "text-primary"
                        : isCompleted
                        ? "text-green-600"
                        : "text-muted-foreground"
                    )}
                  >
                    {step.title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {step.description}
                  </p>
                </div>
              </div>

              {/* Connector Line */}
              {index < steps.length - 1 && (
                <div className="flex-1 mx-4">
                  <div
                    className={cn(
                      "h-0.5 w-full",
                      currentStep > step.number
                        ? "bg-green-500"
                        : "bg-muted-foreground/20"
                    )}
                  />
                </div>
              )}
            </React.Fragment>
          )
        })}
      </div>
      
      {/* Additional info */}
      {hasChanges && (
        <div className="mt-4 text-center">
          <p className="text-sm text-amber-600 flex items-center justify-center gap-2">
            <AlertCircle className="h-4 w-4" />
            You have unsaved changes
          </p>
        </div>
      )}
    </div>
  )
}
