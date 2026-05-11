"use client"

import * as React from "react"
import {
  CheckCircle,
  Package,
  PackageSearch,
  RotateCcw,
  Truck,
} from "lucide-react"

import type { LucideIcon } from "lucide-react"
import type { DeliveryCategory } from "../_lib/status-categories"

import { cn } from "@/lib/utils"

import { DELIVERY_CATEGORIES } from "../_lib/status-categories"

const CATEGORY_ICONS: Record<DeliveryCategory, LucideIcon> = {
  "new-parcels": Package,
  "waiting-pickup": PackageSearch,
  "in-progress": Truck,
  delivered: CheckCircle,
  returns: RotateCcw,
}

const CATEGORY_COLORS: Record<
  DeliveryCategory,
  { bg: string; text: string; icon: string }
> = {
  "new-parcels": {
    bg: "bg-blue-500/10",
    text: "text-blue-700 dark:text-blue-400",
    icon: "text-blue-600",
  },
  "waiting-pickup": {
    bg: "bg-purple-500/10",
    text: "text-purple-700 dark:text-purple-400",
    icon: "text-purple-600",
  },
  "in-progress": {
    bg: "bg-amber-500/10",
    text: "text-amber-700 dark:text-amber-400",
    icon: "text-amber-600",
  },
  delivered: {
    bg: "bg-green-500/10",
    text: "text-green-700 dark:text-green-400",
    icon: "text-green-600",
  },
  returns: {
    bg: "bg-red-500/10",
    text: "text-red-700 dark:text-red-400",
    icon: "text-red-600",
  },
}

interface DeliveryPageHeaderProps {
  category: DeliveryCategory
  className?: string
  children?: React.ReactNode
  title?: string
  description?: string
}

export function DeliveryPageHeader({
  category,
  className,
  children,
  title,
  description,
}: DeliveryPageHeaderProps) {
  const config = DELIVERY_CATEGORIES[category]
  const Icon = CATEGORY_ICONS[category]
  const colors = CATEGORY_COLORS[category]

  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-lg",
            colors.bg
          )}
        >
          <Icon className={cn("h-6 w-6", colors.icon)} />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{title ?? config.title}</h1>
          <p className="text-muted-foreground">
            {description ?? config.description}
          </p>
        </div>
      </div>
      {children}
    </div>
  )
}
