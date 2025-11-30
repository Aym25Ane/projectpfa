"use client"

import { useEffect } from "react"
import { useSession } from "next-auth/react"

const ACCESS_FLAG_KEY = "ma-offline-access"
const LOCALE_KEY = "ma-last-locale"

interface OfflineAccessSyncProps {
  locale: string
}

export default function OfflineAccessSync({ locale }: OfflineAccessSyncProps) {
  const { status } = useSession()

  useEffect(() => {
    if (typeof window === "undefined") return

    if (status === "authenticated") {
      try {
        window.localStorage.setItem(ACCESS_FLAG_KEY, "granted")
        window.localStorage.setItem(LOCALE_KEY, locale)
      } catch (error) {
        console.warn("[offline-access] Failed to persist flag", error)
      }
      return
    }

    if (status === "unauthenticated") {
      try {
        window.localStorage.removeItem(ACCESS_FLAG_KEY)
      } catch (error) {
        console.warn("[offline-access] Failed to clear flag", error)
      }
    }
  }, [status, locale])

  return null
}
