"use client"

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

import type { DeliveryCompanyPerformance } from "../types"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"

interface DeliveryPerformanceChartProps {
  data: DeliveryCompanyPerformance[]
}

const chartConfig = {
  delivered: {
    label: "Delivered",
    color: "hsl(var(--chart-2))",
  },
  cancelled: {
    label: "Cancelled",
    color: "hsl(var(--chart-5))",
  },
  returned: {
    label: "Returned",
    color: "hsl(var(--chart-4))",
  },
} satisfies ChartConfig

export function DeliveryPerformanceChart({ data }: DeliveryPerformanceChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Delivery Company Performance</CardTitle>
        <CardDescription>
          Orders breakdown by delivery company
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" horizontal={false} />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) =>
                new Intl.NumberFormat("en-US", {
                  notation: "compact",
                }).format(value)
              }
              className="text-xs"
            />
            <YAxis
              dataKey="company"
              type="category"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={100}
              className="text-xs"
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar
              dataKey="delivered"
              stackId="a"
              fill="var(--color-delivered)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="cancelled"
              stackId="a"
              fill="var(--color-cancelled)"
              radius={[0, 0, 0, 0]}
            />
            <Bar
              dataKey="returned"
              stackId="a"
              fill="var(--color-returned)"
              radius={[4, 4, 4, 4]}
            />
            <ChartLegend content={<ChartLegendContent />} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
