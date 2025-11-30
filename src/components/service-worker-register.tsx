"use client"

import { useEffect } from "react"

const SW_PATH = "/sw.js"

const isDev = process.env.NODE_ENV === "development"
const enableDevRegistration = process.env.NEXT_PUBLIC_ENABLE_PWA_DEV === "true"

function log(...args: unknown[]) {
  if (process.env.NODE_ENV !== "production") {
    console.log("[PWA]", ...args)
  }
}

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return
    if (!("serviceWorker" in navigator)) return
    if (isDev && !enableDevRegistration) {
      log(
        "Skipping service worker registration in development. Set NEXT_PUBLIC_ENABLE_PWA_DEV=true to test locally."
      )
      return
    }

    let registration: ServiceWorkerRegistration | undefined
    let isUnmounted = false

    const register = async () => {
      try {
        registration = await navigator.serviceWorker.register(SW_PATH, {
          scope: "/",
        })
        if (isUnmounted) {
          registration.unregister()
          return
        }

        log("Service worker registered", registration.scope)

        registration.addEventListener("updatefound", () => {
          const installingWorker = registration?.installing
          installingWorker?.addEventListener("statechange", () => {
            if (
              installingWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              log(
                "New service worker available. It will take control on next reload."
              )
            }
          })
        })
      } catch (error) {
        console.error("[PWA] Failed to register service worker", error)
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        registration?.update().catch((error) => {
          log("Service worker update failed", error)
        })
      }
    }

    const handleOnline = () => {
      registration?.update().catch((error) => {
        log("Service worker update failed", error)
      })
    }

    register()

    document.addEventListener("visibilitychange", handleVisibilityChange)
    window.addEventListener("online", handleOnline)

    return () => {
      isUnmounted = true
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      window.removeEventListener("online", handleOnline)
    }
  }, [])

  return null
}
