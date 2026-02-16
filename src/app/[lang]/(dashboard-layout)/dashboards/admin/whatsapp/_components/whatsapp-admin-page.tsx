"use client"

import { useState } from "react"
import {
  Activity,
  CheckCircle2,
  MessageSquare,
  Phone,
  Settings2,
  Shield,
  Users,
  Webhook,
  XCircle,
} from "lucide-react"

import type { LocaleType } from "@/types"
import type {
  WhatsAppConfigData,
  WhatsAppGroupData,
  WhatsAppStats,
} from "../_lib/queries"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { WhatsAppConfigForm } from "./whatsapp-config-form"
import { WhatsAppGroupsTab } from "./whatsapp-groups-tab"
import { WhatsAppNumberAccessTab } from "./whatsapp-number-access-tab"
import { WhatsAppStatsCards } from "./whatsapp-stats-cards"

interface WhatsAppAdminPageProps {
  config: WhatsAppConfigData | null
  stats: WhatsAppStats
  groups: WhatsAppGroupData[]
  sellers: Array<{
    id: string
    firstName: string
    lastName: string
    phone: string
  }>
  locale: LocaleType
}

export function WhatsAppAdminPage({
  config,
  stats,
  groups,
  sellers,
  locale: _locale,
}: WhatsAppAdminPageProps) {
  const [activeTab, setActiveTab] = useState("overview")

  const isConfigured = config !== null
 

  return (
    <div className="space-y-6">
      {/* Header */}
        

      {/* Not configured warning */}
      {!isConfigured && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="flex items-center gap-4 py-4">
            <Settings2 className="h-8 w-8 text-amber-600" />
            <div>
              <p className="font-medium text-amber-800">
                WhatsApp not configured
              </p>
              <p className="text-sm text-amber-700">
                Configure your WhatsApp provider to start sending messages.
              </p>
            </div>
            <Button
              variant="outline"
              className="ml-auto"
              onClick={() => setActiveTab("settings")}
            >
              Configure Now
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="h-auto flex-wrap justify-start gap-1 bg-transparent p-0">
          <TabsTrigger
            value="overview"
            className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            <Activity className="h-4 w-4" />
            <span>Overview</span>
          </TabsTrigger>
          <TabsTrigger
            value="groups"
            className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            <Users className="h-4 w-4" />
            <span>Groups</span>
            {groups.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {groups.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="settings"
            className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            <Settings2 className="h-4 w-4" />
            <span>Settings</span>
          </TabsTrigger>
          <TabsTrigger
            value="number-access"
            className="gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            <Phone className="h-4 w-4" />
            <span>Number Access</span>
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Stats */}
          <WhatsAppStatsCards stats={stats} config={config} />

          {/* Quick Info Cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Provider Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="h-4 w-4" />
                  Provider Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Provider
                  </span>
                  <Badge variant="outline" className="capitalize">
                    {config?.provider ?? "Not set"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Rate Limit
                  </span>
                  <span className="text-sm font-medium">
                    {config?.rateLimitPerMinute ?? 12}/min
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Message Delay
                  </span>
                  <span className="text-sm font-medium">
                    {config?.minDelayMs ?? 5000}ms -{" "}
                    {config?.maxDelayMs ?? 10000}ms
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Webhook Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Webhook className="h-4 w-4" />
                  Webhook Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Endpoint
                  </span>
                  <code className="text-xs bg-muted px-2 py-1 rounded">
                    /api/whatsapp-webhook
                  </code>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Last Check
                  </span>
                  <span className="text-sm">
                    {config?.lastHealthCheck
                      ? new Date(config.lastHealthCheck).toLocaleString()
                      : "Never"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    Secret Configured
                  </span>
                  {config?.wasenderWebhookSecret ? (
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500" />
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Compliance Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Shield className="h-4 w-4" />
                Compliance Settings
              </CardTitle>
              <CardDescription>
                Settings to prevent account flagging and blocking
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    Max Messages/Day
                  </p>
                  <p className="text-2xl font-semibold">
                    {config?.maxMessagesPerDay ?? 1000}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    Active Hours/Day
                  </p>
                  <p className="text-2xl font-semibold">
                    {config?.maxHoursPerDay ?? 6}h
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    Consecutive Days
                  </p>
                  <p className="text-2xl font-semibold">
                    {config?.maxConsecutiveDays ?? 3}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide">
                    Target Response Rate
                  </p>
                  <p className="text-2xl font-semibold">
                    {config?.targetResponseRate ?? 30}%
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Groups Tab */}
        <TabsContent value="groups">
          <WhatsAppGroupsTab groups={groups} sellers={sellers} />
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <WhatsAppConfigForm config={config} />
        </TabsContent>

        {/* Number Access Tab */}
        <TabsContent value="number-access">
          <WhatsAppNumberAccessTab
            inboundAllowedSellers={config?.inboundAllowedSellers}
            sellers={sellers}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
