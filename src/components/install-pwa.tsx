"use client"

import { useCallback, useEffect, useState } from "react"
import { Download } from "lucide-react"

import { cn } from "@/lib/utils"

import { Button } from "@/components/ui/button"

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: Array<string>
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed"
    platform: string
  }>
  prompt(): Promise<void>
}

/* ── Shared singleton so multiple consumers share the same prompt ── */
let _prompt: BeforeInstallPromptEvent | null = null
let _listeners: Array<() => void> = []

function subscribe(cb: () => void) {
  _listeners.push(cb)
  return () => {
    _listeners = _listeners.filter((l) => l !== cb)
  }
}

function notify() {
  _listeners.forEach((l) => l())
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault()
    _prompt = e as BeforeInstallPromptEvent
    notify()
  })
}

/** Hook – returns { canInstall, install() } */
export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState(!!_prompt)

  useEffect(() => {
    setCanInstall(!!_prompt)
    return subscribe(() => setCanInstall(!!_prompt))
  }, [])

  const install = useCallback(async () => {
    if (!_prompt) return
    await _prompt.prompt()
    const choice = await _prompt.userChoice
    if (choice.outcome === "accepted") {
      _prompt = null
      notify()
    }
  }, [])

  return { canInstall, install }
}

/** Inline button – renders nothing when install is unavailable */
export default function InstallPWA({ className }: { className?: string }) {
  const { canInstall, install } = usePwaInstall()

  if (!canInstall) return null

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={install}
      className={cn(
        "h-7 gap-1.5 rounded-full border border-green-600/30 bg-green-600/10 px-3 text-xs font-medium text-green-700 hover:bg-green-600/20 hover:text-green-800 dark:border-green-400/20 dark:bg-green-400/10 dark:text-green-300 dark:hover:bg-green-400/20",
        className
      )}
    >
      <Download className="h-3 w-3" />
      Install App
    </Button>
  )
}
