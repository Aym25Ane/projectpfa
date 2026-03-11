"use client"

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"
import {
  CheckCircle,
  Clock,
  Package,
  PhoneOff,
  RotateCcw,
  XCircle,
} from "lucide-react"

import type { DeliveryBreakdownData } from "../types"

import { cn } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface DeliveryBreakdownChartProps {
  data: DeliveryBreakdownData[]
  title: string
  emptyLabel: string
  labels: {
    inProgress: string
    delivered: string
    returned: string
    cancelled: string
    noAnswer: string
    postponed: string
  }
}

const STATUS_ICONS = {
  inProgress: Clock,
  delivered: CheckCircle,
  returned: RotateCcw,
  cancelled: XCircle,
  noAnswer: PhoneOff,
  postponed: Package,
} as const

export function DeliveryBreakdownChart({
  data,
  title,
  emptyLabel,
  labels,
}: DeliveryBreakdownChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0)

  // Map data to include translated labels
  const chartData = data.map((item) => ({
    ...item,
    label: labels[item.name as keyof typeof labels] || item.name,
  }))

  if (total === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center">
          <p className="text-sm text-muted-foreground">{emptyLabel}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex min-w-0 flex-col items-center gap-4 md:flex-row">
          {/* Donut Chart */}
          <div className="h-[180px] w-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Legend */}
          <div className="w-full min-w-0 flex-1 space-y-2">
            {chartData.map((item, index) => {
              const IconComponent =
                STATUS_ICONS[item.name as keyof typeof STATUS_ICONS] || Package
              return (
                <div
                  key={item.name}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="flex h-6 w-6 items-center justify-center rounded-full"
                      style={{ backgroundColor: `${item.color}20` }}
                    >
                      <IconComponent
                        className="h-3.5 w-3.5"
                        style={{ color: item.color }}
                      />
                    </div>
                    <span className="min-w-0 truncate font-medium">
                      {item.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="tabular-nums">{item.value}</span>
                    <span
                      className={cn(
                        "w-12 text-right font-medium tabular-nums",
                        index === 0 && "text-foreground"
                      )}
                    >
                      {item.percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
