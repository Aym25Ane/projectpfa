"use client"

import {
  CheckCircle,
  Clock,
  DollarSign,
  Package,
  RotateCcw,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
  XCircle,
} from "lucide-react"

import type { DashboardStats } from "../types"

import { formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

interface DashboardStatsCardsProps {
  stats: DashboardStats
  dictionary: {
    cards: {
      totalOrders: { title: string }
      totalRevenue: { title: string }
      inDelivery: { title: string }
      completed: { title: string }
      returned: { title: string }
      cancelled: { title: string }
      successRate: { title: string }
      avgOrderValue: { title: string }
      availableWithdrawal: { title: string }
      pendingWithdrawal: { title: string }
      notConfirmed: { title: string }
      processing: { title: string }
    }
  }
}

interface StatCardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  trend?: number
  variant?: "default" | "success" | "warning" | "danger" | "info" | "muted"
  size?: "sm" | "md"
}

function StatCard({
  title,
  value,
  icon,
  trend,
  variant = "default",
  size = "md",
}: StatCardProps) {
  // Solid background colors for better visibility
  const variantStyles = {
    default: "bg-slate-50 dark:bg-slate-900",
    success: "bg-emerald-50 dark:bg-emerald-950",
    warning: "bg-amber-50 dark:bg-amber-950",
    danger: "bg-red-50 dark:bg-red-950",
    info: "bg-blue-50 dark:bg-blue-950",
    muted: "bg-gray-100 dark:bg-gray-900",
  }

  const iconVariants = {
    default: "text-slate-600 dark:text-slate-400",
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-red-600 dark:text-red-400",
    info: "text-blue-600 dark:text-blue-400",
    muted: "text-gray-500 dark:text-gray-500",
  }

  const valueColors = {
    default: "text-slate-900 dark:text-slate-100",
    success: "text-emerald-700 dark:text-emerald-300",
    warning: "text-amber-700 dark:text-amber-300",
    danger: "text-red-700 dark:text-red-300",
    info: "text-blue-700 dark:text-blue-300",
    muted: "text-gray-600 dark:text-gray-400",
  }

  return (
    <div
      className={cn(
        "rounded-xl p-3 transition-shadow hover:shadow-sm",
        variantStyles[variant],
        size === "sm" && "p-2.5"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider truncate">
            {title}
          </p>
          <p
            className={cn(
              "font-bold truncate",
              valueColors[variant],
              size === "md" ? "text-lg" : "text-base"
            )}
          >
            {value}
          </p>
          {trend !== undefined && (
            <div className="flex items-center gap-1 mt-0.5">
              {trend >= 0 ? (
                <TrendingUp className="h-3 w-3 text-emerald-500" />
              ) : (
                <TrendingDown className="h-3 w-3 text-red-500" />
              )}
              <span
                className={cn(
                  "text-[10px] font-semibold",
                  trend >= 0 ? "text-emerald-600" : "text-red-600"
                )}
              >
                {trend >= 0 ? "+" : ""}
                {trend.toFixed(0)}%
              </span>
            </div>
          )}
        </div>
        <div className={cn("shrink-0", iconVariants[variant])}>{icon}</div>
      </div>
    </div>
  )
}

export function DashboardStatsCards({
  stats,
  dictionary,
}: DashboardStatsCardsProps) {
  return (
    <div className="space-y-3">
      {/* Primary Stats Row - 2x2 grid on mobile */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <StatCard
          title={dictionary.cards.totalRevenue.title}
          value={formatPrice(stats.totalRevenue)}
          icon={<DollarSign className="h-5 w-5" />}
          trend={stats.revenueChange}
          variant="success"
        />
        <StatCard
          title={dictionary.cards.totalOrders.title}
          value={stats.totalOrders}
          icon={<Package className="h-5 w-5" />}
          trend={stats.ordersChange}
          variant="info"
        />
        <StatCard
          title={dictionary.cards.avgOrderValue.title}
          value={formatPrice(stats.avgOrderValue)}
          icon={<TrendingUp className="h-5 w-5" />}
          variant="default"
        />
        <StatCard
          title={dictionary.cards.successRate.title}
          value={`${stats.successRate.toFixed(0)}%`}
          icon={<CheckCircle className="h-5 w-5" />}
          variant={
            stats.successRate >= 70
              ? "success"
              : stats.successRate >= 50
                ? "warning"
                : "danger"
          }
        />
      </div>

      {/* Order Status - Compact 3x2 grid on mobile */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard
          title={dictionary.cards.notConfirmed.title}
          value={stats.notConfirmedOrders}
          icon={<Clock className="h-4 w-4" />}
          variant={stats.notConfirmedOrders > 0 ? "warning" : "muted"}
          size="sm"
        />
        <StatCard
          title={dictionary.cards.processing.title}
          value={stats.processingOrders}
          icon={<Package className="h-4 w-4" />}
          variant={stats.processingOrders > 0 ? "info" : "muted"}
          size="sm"
        />
        <StatCard
          title={dictionary.cards.inDelivery.title}
          value={stats.inDeliveryOrders}
          icon={<Truck className="h-4 w-4" />}
          variant={stats.inDeliveryOrders > 0 ? "info" : "muted"}
          size="sm"
        />
        <StatCard
          title={dictionary.cards.completed.title}
          value={stats.completedOrders}
          icon={<CheckCircle className="h-4 w-4" />}
          variant="success"
          size="sm"
        />
        <StatCard
          title={dictionary.cards.returned.title}
          value={stats.returnedOrders}
          icon={<RotateCcw className="h-4 w-4" />}
          variant={stats.returnedOrders > 0 ? "danger" : "muted"}
          size="sm"
        />
        <StatCard
          title={dictionary.cards.cancelled.title}
          value={stats.cancelledOrders}
          icon={<XCircle className="h-4 w-4" />}
          variant={stats.cancelledOrders > 0 ? "danger" : "muted"}
          size="sm"
        />
      </div>

      {/* Withdrawal Stats - 2 columns */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <StatCard
          title={dictionary.cards.availableWithdrawal.title}
          value={formatPrice(stats.availableForWithdrawal)}
          icon={<Wallet className="h-5 w-5" />}
          variant="success"
        />
        <StatCard
          title={dictionary.cards.pendingWithdrawal.title}
          value={formatPrice(stats.pendingWithdrawal)}
          icon={<Clock className="h-5 w-5" />}
          variant="warning"
        />
      </div>
    </div>
  )
}
