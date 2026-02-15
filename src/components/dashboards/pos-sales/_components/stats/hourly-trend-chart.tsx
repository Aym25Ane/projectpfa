"use client"

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import type { HourlyTrend } from "../../_lib/types"

import { formatCurrency } from "@/lib/utils"

import { useIsRtl } from "@/hooks/use-is-rtl"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

interface HourlyTrendChartProps {
  data: HourlyTrend[]
  title?: string
  salesLabel: string
  revenueLabel: string
  locale: string
}

export function HourlyTrendChart({
  data,
  title,
  salesLabel,
  revenueLabel,
  locale,
}: HourlyTrendChartProps) {
  const isRtl = useIsRtl()

  const chartConfig = {
    salesCount: {
      label: salesLabel,
      color: "hsl(var(--chart-1))",
    },
    revenue: {
      label: revenueLabel,
      color: "hsl(var(--chart-2))",
    },
  }

  // Format hour for display (e.g., "9 AM", "2 PM")
  const formatHour = (hour: number) =>
    new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      hour12: true,
    }).format(new Date(Date.UTC(2000, 0, 1, hour, 0, 0)))

  const chartData = data.map((d) => ({
    ...d,
    hourLabel: formatHour(d.hour),
  }))

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[250px] w-full">
          <AreaChart
            accessibilityLayer
            data={chartData}
            margin={{ left: 0, right: 0, top: 10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="fillSales" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="hsl(var(--chart-1))"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="hsl(var(--chart-1))"
                  stopOpacity={0.1}
                />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              reversed={isRtl}
              dataKey="hourLabel"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              tick={{ fontSize: 10 }}
            />
            <YAxis hide />
            <ChartTooltip
              cursor={{ strokeDasharray: "3 3" }}
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    if (name === "revenue") {
                      return formatCurrency(value as number)
                    }
                    return value
                  }}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="salesCount"
              stroke="hsl(var(--chart-1))"
              fill="url(#fillSales)"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
