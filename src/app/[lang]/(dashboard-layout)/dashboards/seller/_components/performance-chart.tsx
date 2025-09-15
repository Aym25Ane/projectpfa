"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"
import { formatCurrency, formatDateShort, formatNumberToCompact } from "@/lib/utils"
import Link from "next/link"
import type { PerformanceData } from "../types"

interface PerformanceChartProps {
  data: PerformanceData[]
  isLoading?: boolean
}

// Simple mobile-first chart using CSS bars
function SimpleChart({ data }: { data: PerformanceData[] }) {
  if (data.length === 0) return null

  const maxRevenue = Math.max(...data.map(d => d.revenue))
  
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Daily Performance (Last 7 days)</span>
        <span>Revenue</span>
      </div>
      
      <div className="space-y-2">
        {data.slice(-7).map((item, index) => (
          <div key={item.period} className="flex items-center space-x-3">
            <div className="text-xs text-muted-foreground w-12 text-right">
              {formatDateShort(item.date)}
            </div>
            <div className="flex-1 bg-muted rounded-full h-6 relative overflow-hidden">
              <div 
                className="bg-gradient-to-r from-primary to-primary/80 h-full rounded-full transition-all duration-500 flex items-center justify-end pr-2"
                style={{ 
                  width: maxRevenue > 0 ? `${(item.revenue / maxRevenue) * 100}%` : '0%',
                  minWidth: item.revenue > 0 ? '20px' : '0px'
                }}
              >
                {item.revenue > 0 && (
                  <span className="text-xs text-primary-foreground font-medium">
                    {formatNumberToCompact(item.revenue)}
                  </span>
                )}
              </div>
            </div>
            <div className="text-xs text-muted-foreground w-16 text-right">
              {item.orders} order{item.orders !== 1 ? 's' : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function PerformanceChart({ data, isLoading = false }: PerformanceChartProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="animate-pulse space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center space-x-3">
                  <div className="w-12 h-4 bg-muted rounded"></div>
                  <div className="flex-1 h-6 bg-muted rounded"></div>
                  <div className="w-16 h-4 bg-muted rounded"></div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0)
  const totalOrders = data.reduce((sum, item) => sum + item.orders, 0)
  const totalSales = data.reduce((sum, item) => sum + item.sales, 0)
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0

  const recentData = data.slice(-7)
  const previousPeriodData = data.slice(-14, -7)
  const recentRevenue = recentData.reduce((sum, item) => sum + item.revenue, 0)
  const previousRevenue = previousPeriodData.reduce((sum, item) => sum + item.revenue, 0)
  
  const growthRate = previousRevenue > 0 
    ? ((recentRevenue - previousRevenue) / previousRevenue) * 100 
    : 0

  if (data.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg">Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <DynamicIcon name="TrendingUp" className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">No performance data available</p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboards/seller/orders/new">
                Create Your First Order
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Performance</CardTitle>
          <Badge 
            variant="outline" 
            className={`${growthRate >= 0 ? 'text-primary border-primary/20' : 'text-destructive border-destructive/20'}`}
          >
            <DynamicIcon 
              name={growthRate >= 0 ? "TrendingUp" : "TrendingDown"} 
              className="h-3 w-3 mr-1" 
            />
            {Math.abs(growthRate).toFixed(1)}%
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        {/* Key Metrics - Mobile Optimized */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="text-center p-3 bg-primary/10 rounded-lg">
            <p className="text-xs text-primary font-medium">Total Revenue</p>
            <p className="text-lg font-bold text-foreground">
              {formatCurrency(totalRevenue)}
            </p>
          </div>
          <div className="text-center p-3 bg-primary/10 rounded-lg">
            <p className="text-xs text-primary font-medium">Total Orders</p>
            <p className="text-lg font-bold text-foreground">
              {formatNumberToCompact(totalOrders)}
            </p>
          </div>
        </div>

        {/* Chart */}
        <SimpleChart data={data} />

        {/* Additional Metrics */}
        <div className="mt-6 pt-4 border-t grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center space-x-3 p-3 bg-muted rounded-lg">
            <DynamicIcon name="Target" className="h-5 w-5 text-accent-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Avg Order Value</p>
              <p className="text-sm font-semibold text-foreground">
                {formatCurrency(averageOrderValue)}
              </p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3 p-3 bg-muted rounded-lg">
            <DynamicIcon name="ShoppingBag" className="h-5 w-5 text-accent-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Total Sales</p>
              <p className="text-sm font-semibold text-foreground">
                {formatNumberToCompact(totalSales)}
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2 mt-4">
          <Button variant="outline" className="flex-1 h-10 text-sm" asChild>
            <Link href="/dashboards/seller/analytics">
              <DynamicIcon name="Activity" className="h-4 w-4 mr-2" />
              Detailed Analytics
            </Link>
          </Button>
          
          <Button variant="outline" className="flex-1 h-10 text-sm" asChild>
            <Link href="/dashboards/seller/reports">
              <DynamicIcon name="File" className="h-4 w-4 mr-2" />
              Export Report
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
