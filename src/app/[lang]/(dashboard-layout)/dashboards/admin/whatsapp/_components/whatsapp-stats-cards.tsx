"use client"

import { Ban, MessageSquare, TrendingUp, Users } from "lucide-react"

import type { WhatsAppConfigData, WhatsAppStats } from "../_lib/queries"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface WhatsAppStatsCardsProps {
  stats: WhatsAppStats
  config: WhatsAppConfigData | null
}

export function WhatsAppStatsCards({ stats, config }: WhatsAppStatsCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* Messages Today */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Messages Today</CardTitle>
          <MessageSquare className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.messagesToday}</div>
          <p className="text-xs text-muted-foreground">
            {stats.messagesThisWeek} this week
          </p>
        </CardContent>
      </Card>

      {/* Messages This Month */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Messages This Month
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.messagesThisMonth}</div>
          <p className="text-xs text-muted-foreground">
            Limit: {config?.maxMessagesPerDay ?? 1000}/day
          </p>
        </CardContent>
      </Card>

      {/* Response Rate */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Response Rate</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {stats.averageResponseRate !== null
              ? `${stats.averageResponseRate.toFixed(1)}%`
              : "N/A"}
          </div>
          <p className="text-xs text-muted-foreground">
            Target: {config?.targetResponseRate ?? 30}%
          </p>
        </CardContent>
      </Card>

      {/* Blocked Numbers */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Blocked Numbers</CardTitle>
          <Ban className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.totalOptOuts}</div>
          <p className="text-xs text-muted-foreground">
            +{stats.recentOptOuts} this week
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
