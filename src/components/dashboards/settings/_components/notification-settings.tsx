"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Bell, Mail, MessageSquare, ShoppingCart, AlertTriangle, BarChart3 } from "lucide-react"

interface NotificationPreference {
  id: string
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  enabled: boolean
  category: 'communication' | 'business' | 'system'
}

// interface NotificationSettingsProps {
//   user?: {
//     id: string
//     notifications?: any
//   }
// }

export function NotificationSettings() {
  const [isPending, startTransition] = useTransition()
  const [preferences, setPreferences] = useState<NotificationPreference[]>([
    // Communication Notifications
    {
      id: 'emailNotifications',
      title: 'Email Notifications',
      description: 'Receive important updates via email',
      icon: Mail,
      enabled: true,
      category: 'communication'
    },
    {
      id: 'smsNotifications', 
      title: 'SMS Notifications',
      description: 'Get urgent alerts via text message',
      icon: MessageSquare,
      enabled: false,
      category: 'communication'
    },
    
    // Business Notifications
    {
      id: 'orderUpdates',
      title: 'Order Updates',
      description: 'Notifications for new orders, status changes, and deliveries',
      icon: ShoppingCart,
      enabled: true,
      category: 'business'
    },
    {
      id: 'promotionalEmails',
      title: 'Promotional Emails', 
      description: 'Marketing emails about new products and special offers',
      icon: Bell,
      enabled: false,
      category: 'business'
    },
    {
      id: 'weeklyReports',
      title: 'Weekly Reports',
      description: 'Summary of your sales performance and statistics',
      icon: BarChart3,
      enabled: true,
      category: 'business'
    },
    
    // System Notifications
    {
      id: 'systemAlerts',
      title: 'System Alerts',
      description: 'Important system maintenance and security notifications',
      icon: AlertTriangle,
      enabled: true,
      category: 'system'
    },
  ])

  const togglePreference = (id: string) => {
    setPreferences(prev => 
      prev.map(pref => 
        pref.id === id ? { ...pref, enabled: !pref.enabled } : pref
      )
    )
  }

  const savePreferences = () => {
    startTransition(async () => {
      try {
        // TODO: Implement save preferences action
        console.log('Saving preferences:', preferences)
        
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000))
        
        toast.success("Notification preferences saved successfully")
      } catch (error) {
        console.error("Save preferences error:", error)
        toast.error("Failed to save preferences. Please try again.")
      }
    })
  }

  const resetToDefaults = () => {
    setPreferences(prev =>
      prev.map(pref => ({
        ...pref,
        enabled: ['emailNotifications', 'orderUpdates', 'weeklyReports', 'systemAlerts'].includes(pref.id)
      }))
    )
    toast.success("Reset to default settings")
  }

  const communicationPrefs = preferences.filter(p => p.category === 'communication')
  const businessPrefs = preferences.filter(p => p.category === 'business')
  const systemPrefs = preferences.filter(p => p.category === 'system')

  const enabledCount = preferences.filter(p => p.enabled).length

  return (
    <div className="w-full">
      <CardHeader className="px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-4 sm:pb-6">
        <CardTitle className="text-xl sm:text-2xl font-semibold flex items-center gap-2">
          <Bell className="h-5 w-5 sm:h-6 sm:w-6" />
          Notification Settings
        </CardTitle>
        <CardDescription className="text-sm sm:text-base">
          Customize how and when you receive notifications. ({enabledCount} of {preferences.length} enabled)
        </CardDescription>
      </CardHeader>

      <CardContent className="px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8 space-y-6 sm:space-y-8">
        {/* Communication Preferences */}
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium flex items-center gap-2 mb-1">
              <MessageSquare className="h-5 w-5" />
              Communication Methods
            </h3>
            <p className="text-sm text-muted-foreground">
              Choose how you want to receive notifications
            </p>
          </div>

          <div className="space-y-4">
            {communicationPrefs.map((pref) => {
              const IconComponent = pref.icon
              return (
                <div key={pref.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-start gap-3 flex-1">
                    <IconComponent className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={pref.id} className="text-sm font-medium">
                        {pref.title}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {pref.description}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id={pref.id}
                    checked={pref.enabled}
                    onCheckedChange={() => togglePreference(pref.id)}
                  />
                </div>
              )
            })}
          </div>
        </div>

        <Separator />

        {/* Business Notifications */}
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium flex items-center gap-2 mb-1">
              <ShoppingCart className="h-5 w-5" />
              Business Notifications
            </h3>
            <p className="text-sm text-muted-foreground">
              Stay updated on your business activities
            </p>
          </div>

          <div className="space-y-4">
            {businessPrefs.map((pref) => {
              const IconComponent = pref.icon
              return (
                <div key={pref.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-start gap-3 flex-1">
                    <IconComponent className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={pref.id} className="text-sm font-medium">
                        {pref.title}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {pref.description}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id={pref.id}
                    checked={pref.enabled}
                    onCheckedChange={() => togglePreference(pref.id)}
                  />
                </div>
              )
            })}
          </div>
        </div>

        <Separator />

        {/* System Notifications */}
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-medium flex items-center gap-2 mb-1">
              <AlertTriangle className="h-5 w-5" />
              System Notifications
            </h3>
            <p className="text-sm text-muted-foreground">
              Important system and security alerts (recommended to keep enabled)
            </p>
          </div>

          <div className="space-y-4">
            {systemPrefs.map((pref) => {
              const IconComponent = pref.icon
              return (
                <div key={pref.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-start gap-3 flex-1">
                    <IconComponent className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={pref.id} className="text-sm font-medium">
                        {pref.title}
                      </Label>
                      <p className="text-sm text-muted-foreground">
                        {pref.description}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id={pref.id}
                    checked={pref.enabled}
                    onCheckedChange={() => togglePreference(pref.id)}
                  />
                </div>
              )
            })}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="space-y-4 pt-6 border-t">
          <h3 className="text-lg font-medium">Quick Actions</h3>
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => {
                setPreferences(prev => prev.map(p => ({ ...p, enabled: true })))
                toast.success("All notifications enabled")
              }}
            >
              Enable All
            </Button>
            <Button 
              variant="outline" 
              onClick={() => {
                setPreferences(prev => prev.map(p => ({ 
                  ...p, 
                  enabled: p.category === 'system' // Keep system alerts enabled
                })))
                toast.success("All optional notifications disabled")
              }}
            >
              Disable All (Keep System)
            </Button>
            <Button variant="outline" onClick={resetToDefaults}>
              Reset to Defaults
            </Button>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-6 border-t">
          <Button type="button" variant="outline">
            Cancel
          </Button>
          <Button onClick={savePreferences} disabled={isPending} className="min-w-[100px]">
            {isPending ? "Saving..." : "Save Preferences"}
          </Button>
        </div>
      </CardContent>
    </div>
  )
}
