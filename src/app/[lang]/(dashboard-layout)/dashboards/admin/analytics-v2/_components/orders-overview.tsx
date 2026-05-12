"use client"

import {
  Ban,
  CheckCircle2,
  Clock,
  Package,
  RotateCcw,
  ShoppingCart,
} from "lucide-react"

import type { OrdersOverview as OrdersOverviewType } from "../types"

import { KPICard } from "./kpi-card"

interface OrdersOverviewProps {
  data: OrdersOverviewType
}

export function OrdersOverview({ data }: OrdersOverviewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ShoppingCart className="size-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Orders & Delivery Performance</h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KPICard
          title="Total Orders"
          data={data.totalOrders}
          icon={Package}
          format="number"
          iconColor="hsl(var(--chart-1))"
        />
        <KPICard
          title="Delivered Orders"
          data={data.deliveredOrders}
          icon={CheckCircle2}
          format="number"
          iconColor="hsl(var(--chart-2))"
        />
        <KPICard
          title="Cancelled Orders"
          data={{
            ...data.cancelledOrders,
            trend: "down", // Lower is better for cancellations
          }}
          icon={Ban}
          format="number"
          iconColor="hsl(var(--chart-5))"
        />
        <KPICard
          title="Returned Orders"
          data={{
            ...data.returnedOrders,
            trend: "down", // Lower is better for returns
          }}
          icon={RotateCcw}
          format="number"
          iconColor="hsl(var(--chart-4))"
        />
        <KPICard
          title="Delivery Success Rate"
          data={data.deliverySuccessRate}
          icon={CheckCircle2}
          format="percent"
          iconColor="hsl(var(--chart-2))"
        />
        <KPICard
          title="Avg. Delivery Time"
          data={{
            ...data.averageDeliveryTime,
            trend: "down", // Lower is better for delivery time
          }}
          icon={Clock}
          format="days"
          iconColor="hsl(var(--chart-3))"
        />
      </div>
    </div>
  )
}
