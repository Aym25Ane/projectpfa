"use client"

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"

import type { OrderStatusDistribution } from "../types"

import { cn } from "@/lib/utils"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface OrderStatusChartProps {
  data: OrderStatusDistribution[]
}

export function OrderStatusChart({ data }: OrderStatusChartProps) {
  const totalOrders = data.reduce((sum, item) => sum + item.count, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Order Status Distribution</CardTitle>
        <CardDescription>
          {totalOrders.toLocaleString()} total orders
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-6 md:flex-row md:items-center">
          <div className="h-[200px] w-full md:w-[200px] flex-shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="count"
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 space-y-3">
            {data.map((item) => (
              <div key={item.status} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="size-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-sm font-medium">{item.status}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground">
                    {item.count.toLocaleString()}
                  </span>
                  <span
                    className={cn(
                      "w-12 text-right text-sm font-medium",
                      item.status === "Delivered" && "text-[hsl(var(--chart-2))]",
                      item.status === "Cancelled" && "text-[hsl(var(--chart-5))]",
                      item.status === "Returned" && "text-[hsl(var(--chart-4))]"
                    )}
                  >
                    {item.percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
