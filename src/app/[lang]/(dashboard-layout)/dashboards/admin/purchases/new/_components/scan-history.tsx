"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { History, Scan, User, Trash2, Edit, AlertCircle, CheckCircle, RotateCcw } from "lucide-react"
import type { ActivityLogEntry } from "../types"

interface ScanHistoryProps {
  activities: ActivityLogEntry[]
  onClearHistory?: () => void
}

export function ScanHistory({ activities, onClearHistory }: ScanHistoryProps) {
  const getActivityIcon = (type: ActivityLogEntry['type']) => {
    switch (type) {
      case 'SCAN':
        return <Scan className="h-4 w-4" />
      case 'MANUAL_ADD':
        return <User className="h-4 w-4" />
      case 'REMOVE':
        return <Trash2 className="h-4 w-4" />
      case 'UPDATE':
        return <Edit className="h-4 w-4" />
      case 'ERROR':
        return <AlertCircle className="h-4 w-4" />
      default:
        return <CheckCircle className="h-4 w-4" />
    }
  }

  const getActivityColor = (type: ActivityLogEntry['type']) => {
    switch (type) {
      case 'SCAN':
        return 'default'
      case 'MANUAL_ADD':
        return 'secondary'
      case 'REMOVE':
        return 'destructive'
      case 'UPDATE':
        return 'outline'
      case 'ERROR':
        return 'destructive'
      default:
        return 'default'
    }
  }

  const formatTime = (timestamp: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(timestamp)
  }

  const formatTimeRelative = (timestamp: Date) => {
    const now = new Date()
    const diff = now.getTime() - timestamp.getTime()
    const seconds = Math.floor(diff / 1000)
    
    if (seconds < 60) {
      return `${seconds}s ago`
    } else if (seconds < 3600) {
      return `${Math.floor(seconds / 60)}m ago`
    } else {
      return `${Math.floor(seconds / 3600)}h ago`
    }
  }

  // Group activities by type for summary
  const activitySummary = React.useMemo(() => {
    const summary = activities.reduce((acc, activity) => {
      acc[activity.type] = (acc[activity.type] || 0) + 1
      return acc
    }, {} as Record<string, number>)
    
    return summary
  }, [activities])

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Activity History
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {activities.length} events
            </Badge>
            {onClearHistory && activities.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearHistory}
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Activity Summary */}
        {Object.keys(activitySummary).length > 0 && (
          <>
            <div className="flex flex-wrap gap-2">
              {Object.entries(activitySummary).map(([type, count]) => (
                <Badge
                  key={type}
                  variant={getActivityColor(type as ActivityLogEntry['type'])}
                  className="text-xs"
                >
                  <span className="mr-1">
                    {getActivityIcon(type as ActivityLogEntry['type'])}
                  </span>
                  {type}: {count}
                </Badge>
              ))}
            </div>
            <Separator />
          </>
        )}

        {/* Activity List */}
        {activities.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <History className="h-12 w-12 mx-auto mb-2" />
            <p>No activity yet</p>
            <p className="text-sm">Activity will appear here as you work</p>
          </div>
        ) : (
          <ScrollArea className="h-[300px]">
            <div className="space-y-3">
              {activities.map((activity) => (
                <div
                  key={activity.id}
                  className="flex gap-3 p-3 rounded-lg border bg-card"
                >
                  <div className="flex-shrink-0">
                    <Badge
                      variant={getActivityColor(activity.type)}
                      className="w-8 h-8 rounded-full flex items-center justify-center p-0"
                    >
                      {getActivityIcon(activity.type)}
                    </Badge>
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium">
                          {activity.message}
                        </p>
                        
                        {activity.productName && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Product: {activity.productName}
                          </p>
                        )}
                        
                        {activity.variantDetails && (
                          <p className="text-xs text-muted-foreground">
                            Variant: {activity.variantDetails}
                          </p>
                        )}
                        
                        {activity.quantity && (
                          <p className="text-xs text-muted-foreground">
                            Quantity: {activity.quantity}
                          </p>
                        )}
                        
                        {activity.error && (
                          <p className="text-xs text-destructive mt-1 bg-destructive/10 p-1 rounded">
                            Error: {activity.error}
                          </p>
                        )}
                      </div>
                      
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-muted-foreground">
                          {formatTime(activity.timestamp)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatTimeRelative(activity.timestamp)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}
