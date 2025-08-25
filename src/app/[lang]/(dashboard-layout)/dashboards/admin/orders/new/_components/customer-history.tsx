"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { History, Calendar, DollarSign, Package } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import type { CustomerWithHistory } from "../types"

interface CustomerHistoryProps {
  customer: CustomerWithHistory
}

export function CustomerHistory({ customer }: CustomerHistoryProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Customer History
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Customer Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="text-lg font-semibold">{customer.totalOrders}</div>
            <div className="text-xs text-muted-foreground">Total Orders</div>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="text-lg font-semibold">${customer.totalSpent.toFixed(2)}</div>
            <div className="text-xs text-muted-foreground">Total Spent</div>
          </div>
          <div className="text-center p-3 bg-muted/30 rounded-lg">
            <div className="text-lg font-semibold">
              {customer.lastOrderAt 
                ? formatDistanceToNow(new Date(customer.lastOrderAt), { addSuffix: true })
                : "Never"
              }
            </div>
            <div className="text-xs text-muted-foreground">Last Order</div>
          </div>
        </div>

        {/* Recent Orders */}
        {customer.recentOrders.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium">Recent Orders</h4>
            <div className="space-y-2">
              {customer.recentOrders.map((order) => (
                <div 
                  key={order.id} 
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{order.orderNumber}</span>
                      <Badge 
                        variant={
                          order.status === 'DELIVERED' ? 'default' :
                          order.status === 'PENDING' ? 'secondary' :
                          order.status === 'CANCELLED' ? 'destructive' :
                          'outline'
                        }
                        className="text-xs"
                      >
                        {order.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {formatDistanceToNow(new Date(order.createdAt), { addSuffix: true })}
                      </div>
                      <div className="flex items-center gap-1">
                        <DollarSign className="h-3 w-3" />
                        ${order.finalPrice.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {customer.recentOrders.length === 0 && (
          <div className="text-center py-6">
            <Package className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No previous orders</p>
          </div>
        )}

        {/* Blacklist Warning */}
        {customer.isBlacklisted && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="text-red-800 font-medium">⚠️ Blacklisted Customer</div>
            <div className="text-red-700 text-sm mt-1">
              Reason: {customer.blacklistReason || 'No reason provided'}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
