"use client"

import {
  Ban,
  Calendar,
  CheckCircle2,
  MapPin,
  Phone,
  ShoppingBag,
  TrendingUp,
} from "lucide-react"

import type { SellerCustomerListItem } from "../_lib/types"
import type { SellerDashboardDictionary } from "@/types"

import { formatDate, formatPrice } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"

interface CustomerCardProps {
  customer: SellerCustomerListItem
  dictionary: SellerDashboardDictionary["customers"]
  locale: string
  isActive: boolean
  onClick: () => void
}

function getTag(
  customer: SellerCustomerListItem,
  dictionary: SellerDashboardDictionary["customers"]
) {
  if (customer.isBlacklisted) {
    return {
      label: dictionary.tags.blacklisted,
      className:
        "bg-rose-600 text-white hover:bg-rose-600 dark:bg-rose-600 dark:text-white",
    }
  }

  if (customer.returnedOrders + customer.cancelledOrders > 0) {
    return {
      label: dictionary.tags.atRisk,
      className:
        "bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300",
    }
  }

  if (customer.totalOrders >= 2) {
    return {
      label: dictionary.tags.repeat,
      className:
        "bg-blue-600 text-white hover:bg-blue-600 dark:bg-blue-600 dark:text-white",
    }
  }

  return {
    label: dictionary.tags.new,
    className:
      "bg-slate-100 text-slate-700 hover:bg-slate-100 dark:bg-slate-700/40 dark:text-slate-200",
  }
}

export function CustomerCard({
  customer,
  dictionary,
  locale,
  isActive,
  onClick,
}: CustomerCardProps) {
  const tag = getTag(customer, dictionary)
  const completionRate = Math.round(
    (customer.completedOrders / Math.max(customer.totalOrders, 1)) * 100
  )

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full overflow-hidden rounded-sm border bg-card text-left shadow-sm transition-colors hover:border-primary/35 dark:border-white/10 dark:bg-slate-950/80",
        customer.isBlacklisted &&
          "border-rose-200 bg-rose-50/40 dark:border-rose-500/25 dark:bg-rose-950/10",
        isActive && "border-primary ring-1 ring-primary/20"
      )}
    >
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[0.9rem] font-semibold tracking-tight text-foreground">
              {customer.name || dictionary.list.unknownCustomer}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Phone className="h-3 w-3" />
              <span className="truncate">{customer.phone}</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {customer.isBlacklisted ? (
              <Ban className="h-3 w-3 text-rose-600 dark:text-rose-400" />
            ) : null}
            <Badge className={cn("h-4 rounded-sm px-1.5 py-0 text-[10px]", tag.className)}>
              {tag.label}
            </Badge>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3 w-3" />
            <span className="truncate">
              {customer.lastDestinationCityName || dictionary.list.noCity}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Calendar className="h-3 w-3" />
            <span>
              {formatDate(
                customer.lastOrderAt,
                { month: "short", day: "numeric" },
                locale
              )}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <ShoppingBag className="h-3 w-3" />
            <span>
              {customer.totalOrders} {dictionary.list.ordersLabel.toLowerCase()}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <TrendingUp className="h-3 w-3" />
            <span>
              {formatPrice(customer.averageOrderValue, undefined, locale)} avg
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-border/80 px-3 py-1.5 dark:border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <CheckCircle2
              className={cn(
                "h-3 w-3",
                completionRate >= 80
                  ? "text-emerald-600 dark:text-emerald-400"
                  : completionRate >= 50
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-rose-600 dark:text-rose-400"
              )}
            />
            <span>{completionRate}% completed</span>
          </div>

          <div className="text-[0.92rem] font-semibold tracking-tight text-foreground">
            {formatPrice(customer.totalRevenue, undefined, locale)}
          </div>
        </div>
      </div>
    </button>
  )
}
