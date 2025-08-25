"use client"

import { Badge } from "@/components/ui/badge"
import { CheckCircle, ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface OrderCreationProgressProps {
  currentStep: number
  warehouseSelected: boolean
}

export function OrderCreationProgress({ 
  currentStep, 
  warehouseSelected 
}: OrderCreationProgressProps) {
  const steps = [
    {
      number: 1,
      title: "Select Warehouse",
      description: "Choose warehouse for fulfillment",
      completed: warehouseSelected,
    },
    {
      number: 2,
      title: "Add Products",
      description: "Scan or select products",
      completed: currentStep > 2,
    },
    {
      number: 3,
      title: "Customer Info",
      description: "Enter customer details",
      completed: false,
    },
  ]

  return (
    <div className="flex items-center justify-between w-full max-w-4xl mx-auto">
      {steps.map((step, index) => (
        <div key={step.number} className="flex items-center">
          {/* Step Circle */}
          <div className="flex flex-col items-center">
            <div
              className={cn(
                "flex items-center justify-center w-10 h-10 rounded-full border-2 transition-colors",
                step.completed
                  ? "bg-primary border-primary text-primary-foreground"
                  : currentStep === step.number
                  ? "border-primary text-primary bg-background"
                  : "border-muted-foreground/30 text-muted-foreground bg-background"
              )}
            >
              {step.completed ? (
                <CheckCircle className="h-5 w-5" />
              ) : (
                <span className="text-sm font-medium">{step.number}</span>
              )}
            </div>
            
            {/* Step Info */}
            <div className="mt-2 text-center">
              <div
                className={cn(
                  "text-sm font-medium",
                  step.completed || currentStep === step.number
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                {step.title}
              </div>
              <div className="text-xs text-muted-foreground max-w-24">
                {step.description}
              </div>
            </div>
          </div>

          {/* Arrow Between Steps */}
          {index < steps.length - 1 && (
            <div className="flex items-center mx-4 mb-8">
              <ArrowRight 
                className={cn(
                  "h-4 w-4 transition-colors",
                  step.completed 
                    ? "text-primary" 
                    : "text-muted-foreground/30"
                )} 
              />
            </div>
          )}
        </div>
      ))}

      {/* Current Step Badge */}
      <div className="ml-4">
        <Badge variant="outline" className="text-xs">
          Step {currentStep} of 3
        </Badge>
      </div>
    </div>
  )
}
