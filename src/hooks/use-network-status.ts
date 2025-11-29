"use client"

/**
 * Network Status Hook
 *
 * Provides real-time network connectivity detection with enhanced
 * information about connection quality when available.
 */
import * as React from "react"

export interface NetworkStatus {
  /** Whether the browser reports being online */
  isOnline: boolean
  /** Whether we've verified actual connectivity (not just browser status) */
  isVerified: boolean
  /** Connection type if available (wifi, cellular, etc.) */
  connectionType?: string
  /** Effective connection type (slow-2g, 2g, 3g, 4g) */
  effectiveType?: string
  /** Estimated downlink speed in Mbps */
  downlink?: number
  /** Whether data saver is enabled */
  saveData?: boolean
  /** Timestamp of last status check */
  lastChecked: number
}

interface NetworkInformation extends EventTarget {
  type?: string
  effectiveType?: string
  downlink?: number
  saveData?: boolean
}

declare global {
  interface Navigator {
    connection?: NetworkInformation
    mozConnection?: NetworkInformation
    webkitConnection?: NetworkInformation
  }
}

/**
 * Get the Network Information API connection object if available
 */
function getConnection(): NetworkInformation | undefined {
  if (typeof navigator === "undefined") return undefined
  return (
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection
  )
}

/**
 * Verify actual network connectivity by attempting a simple fetch
 */
async function verifyConnectivity(): Promise<boolean> {
  try {
    // Use a small, cacheable resource to minimize bandwidth
    const response = await fetch("/manifest.json", {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
    return response.ok
  } catch {
    return false
  }
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = React.useState<NetworkStatus>(() => {
    // Initial state - assume online if we can't determine
    const isOnline = typeof navigator !== "undefined" ? navigator.onLine : true
    const connection = getConnection()

    return {
      isOnline,
      isVerified: false,
      connectionType: connection?.type,
      effectiveType: connection?.effectiveType,
      downlink: connection?.downlink,
      saveData: connection?.saveData,
      lastChecked: Date.now(),
    }
  })

  React.useEffect(() => {
    let isMounted = true

    // Update status from browser events
    const updateOnlineStatus = () => {
      const connection = getConnection()
      const isOnline = navigator.onLine

      setStatus((prev) => ({
        ...prev,
        isOnline,
        isVerified: false, // Reset verification on status change
        connectionType: connection?.type,
        effectiveType: connection?.effectiveType,
        downlink: connection?.downlink,
        saveData: connection?.saveData,
        lastChecked: Date.now(),
      }))

      // Verify actual connectivity when coming online
      if (isOnline) {
        verifyConnectivity().then((verified) => {
          if (isMounted) {
            setStatus((prev) => ({
              ...prev,
              isVerified: verified,
              isOnline: verified, // Override if verification fails
              lastChecked: Date.now(),
            }))
          }
        })
      }
    }

    // Handle connection quality changes
    const handleConnectionChange = () => {
      const connection = getConnection()
      if (!connection) return

      setStatus((prev) => ({
        ...prev,
        connectionType: connection.type,
        effectiveType: connection.effectiveType,
        downlink: connection.downlink,
        saveData: connection.saveData,
        lastChecked: Date.now(),
      }))
    }

    // Add event listeners
    window.addEventListener("online", updateOnlineStatus)
    window.addEventListener("offline", updateOnlineStatus)

    const connection = getConnection()
    if (connection) {
      connection.addEventListener("change", handleConnectionChange)
    }

    // Initial verification
    if (navigator.onLine) {
      verifyConnectivity().then((verified) => {
        if (isMounted) {
          setStatus((prev) => ({
            ...prev,
            isVerified: verified,
            isOnline: verified,
            lastChecked: Date.now(),
          }))
        }
      })
    }

    // Cleanup
    return () => {
      isMounted = false
      window.removeEventListener("online", updateOnlineStatus)
      window.removeEventListener("offline", updateOnlineStatus)
      if (connection) {
        connection.removeEventListener("change", handleConnectionChange)
      }
    }
  }, [])

  return status
}

/**
 * Simple hook that just returns online/offline boolean
 */
export function useIsOnline(): boolean {
  const { isOnline } = useNetworkStatus()
  return isOnline
}
