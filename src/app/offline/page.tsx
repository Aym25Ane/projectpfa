"use client"

import { useEffect, useState } from "react"
import { ArrowLeft, Home, RefreshCw, ShoppingCart, WifiOff } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function OfflinePage() {
  const [lastVisitedUrl, setLastVisitedUrl] = useState<string | null>(null)
  const [isOnline, setIsOnline] = useState(false)

  useEffect(() => {
    // Check if we're back online
    setIsOnline(navigator.onLine)

    const handleOnline = () => {
      setIsOnline(true)
      // Optionally auto-redirect when back online
    }
    const handleOffline = () => setIsOnline(false)

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    // Try to get the last visited URL from sessionStorage
    try {
      const lastUrl = sessionStorage.getItem("lastVisitedUrl")
      if (lastUrl) {
        setLastVisitedUrl(lastUrl)
      }
    } catch {
      // sessionStorage might not be available
    }

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  // If we're back online, show a different message
  if (isOnline) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md mx-auto text-center">
          <CardHeader>
            <div className="mx-auto mb-4">
              <div className="h-16 w-16 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                <WifiOff className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <CardTitle className="text-2xl text-green-600 dark:text-green-400">
              You&apos;re Back Online!
            </CardTitle>
            <CardDescription>
              Your internet connection has been restored.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              onClick={() => window.history.back()}
              className="w-full"
              variant="default"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Continue Where You Left Off
            </Button>
            <Button
              onClick={() => (window.location.href = "/")}
              className="w-full"
              variant="outline"
            >
              <Home className="h-4 w-4 mr-2" />
              Go to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md mx-auto text-center">
        <CardHeader>
          <div className="mx-auto mb-4">
            <div className="h-16 w-16 rounded-full bg-orange-100 dark:bg-orange-900 flex items-center justify-center">
              <WifiOff className="h-8 w-8 text-orange-600 dark:text-orange-400" />
            </div>
          </div>
          <CardTitle className="text-2xl">You&apos;re Offline</CardTitle>
          <CardDescription>
            It looks like you&apos;ve lost your internet connection.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
            <p className="font-medium mb-2">What you can do:</p>
            <ul className="text-left space-y-1">
              <li>• Access previously cached pages</li>
              <li>• Use POS with offline mode enabled</li>
              <li>• View saved products and orders</li>
            </ul>
          </div>

          <div className="grid gap-2">
            <Button
              onClick={() => window.location.reload()}
              className="w-full"
              variant="default"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>

            {lastVisitedUrl?.includes("/pos") && (
              <Button
                onClick={() => (window.location.href = lastVisitedUrl)}
                className="w-full"
                variant="secondary"
              >
                <ShoppingCart className="h-4 w-4 mr-2" />
                Return to POS (Offline Mode)
              </Button>
            )}

            <Button
              onClick={() => window.history.back()}
              className="w-full"
              variant="outline"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Go Back
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
