"use client"

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"

import { cn } from "@/lib/utils"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface PaymentMethodChartProps {
  data: Record<string, number>
  title?: string
}

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
]

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Cash",
  CARD: "Card",
  BANK_TRANSFER: "Bank Transfer",
  MOBILE_PAYMENT: "Mobile Payment",
  LOAN: "Loan",
}

export function PaymentMethodChart({
  data,
  title = "Payment Methods",
}: PaymentMethodChartProps) {
  const total = Object.values(data).reduce((sum, count) => sum + count, 0)

  const chartData = Object.entries(data).map(([method, count], index) => ({
    name: PAYMENT_LABELS[method] || method,
    value: count,
    percentage: total > 0 ? ((count / total) * 100).toFixed(1) : 0,
    color: COLORS[index % COLORS.length],
  }))

  if (chartData.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex h-[200px] items-center justify-center">
          <p className="text-sm text-muted-foreground">No data available</p>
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
          <div className="w-full min-w-0 flex-1 space-y-2">
            {chartData.map((item, index) => (
              <div
                key={item.name}
                className="flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="min-w-0 truncate font-medium">{item.name}</span>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground">
                  <span>{item.value}</span>
                  <span
                    className={cn(
                      "w-12 text-right font-medium",
                      index === 0 && "text-foreground"
                    )}
                  >
                    {item.percentage}%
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
