"use client"

import { useEffect, useState } from "react"
import { Download, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: Array<string>
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed"
    platform: string
  }>
  prompt(): Promise<void>
}

export default function InstallPWA() {
  const [supportsPWA, setSupportsPWA] = useState(false)
  const [promptInstall, setPromptInstall] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setSupportsPWA(true)
      setPromptInstall(e as BeforeInstallPromptEvent)
      setIsVisible(true)
      console.log("PWA install prompt available")
    }

    window.addEventListener("beforeinstallprompt", handler)

    // For testing purposes, show a demo install button after 3 seconds
    // Remove this in production
    const testTimeout = setTimeout(() => {
      if (!supportsPWA && process.env.NODE_ENV === "development") {
        console.log(
          "No PWA prompt detected - showing demo install button for testing"
        )
        setIsVisible(true)
      }
    }, 3000)

    return () => {
      window.removeEventListener("beforeinstallprompt", handler)
      clearTimeout(testTimeout)
    }
  }, [supportsPWA])

  const onClick = (evt: React.MouseEvent) => {
    evt.preventDefault()
    if (!promptInstall) {
      // For demo purposes in development
      if (process.env.NODE_ENV === "development") {
        console.log(
          "Demo install button clicked - in production this would trigger actual install"
        )
        setIsVisible(false)
        return
      }
      return
    }
    promptInstall.prompt()
    promptInstall.userChoice.then((choice) => {
      if (choice.outcome === "accepted") {
        setIsVisible(false)
        setSupportsPWA(false)
        console.log("User accepted the install prompt")
      } else {
        console.log("User dismissed the install prompt")
      }
    })
  }

  if (!supportsPWA || !isVisible) {
    return null
  }

  return (
    <Card className="fixed bottom-4 right-4 w-80 z-50 shadow-lg border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Install Maroc Affiliate</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={() => setIsVisible(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <CardDescription className="text-xs">
          Install the app for a better experience with offline access and faster
          loading.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <Button onClick={onClick} size="sm" className="w-full">
          <Download className="h-4 w-4 mr-2" />
          Install App
        </Button>
      </CardContent>
    </Card>
  )
}
