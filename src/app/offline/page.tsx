"use client"

import { useEffect, useState } from "react"

type ConnectionState = "offline" | "restored"

const ACCESS_FLAG_KEY = "ma-offline-access"
const LOCALE_KEY = "ma-last-locale"
const FALLBACK_LOCALE = "en"

const sanitizeLocale = (value: string | null) => {
  if (!value) return FALLBACK_LOCALE
  return /^[a-z]{2}$/i.test(value) ? value.toLowerCase() : FALLBACK_LOCALE
}

export default function OfflinePage() {
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("offline")
  const [hasAccess, setHasAccess] = useState(false)
  const [preferredLocale, setPreferredLocale] = useState(FALLBACK_LOCALE)

  useEffect(() => {
    // We always assume the user is offline when this page is rendered.
    // Only change to "restored" after an actual online event fires.
    const handleOnline = () => setConnectionState("restored")
    const handleOffline = () => setConnectionState("offline")

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return

    try {
      const storedFlag = window.localStorage.getItem(ACCESS_FLAG_KEY)
      setHasAccess(storedFlag === "granted")

      const storedLocale = window.localStorage.getItem(LOCALE_KEY)
      setPreferredLocale(sanitizeLocale(storedLocale))
    } catch (error) {
      console.warn("[offline-page] Unable to read offline access flag", error)
    }
  }, [])

  const posPath = `/${preferredLocale}/dashboards/warehouse/pos`
  const signInPath = `/${preferredLocale}/sign-in`

  if (!hasAccess) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={{ ...styles.iconWrapper, backgroundColor: "#fee2e2" }}>
            <svg
              style={{ ...styles.icon, color: "#dc2626" }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 10V6a4 4 0 10-8 0v4M5 10h14v10H5z"
              />
            </svg>
          </div>
          <h1 style={styles.title}>Offline Workspace Locked</h1>
          <p style={styles.description}>
            Sign in while you have a connection so we can securely cache the POS
            workspace on this device.
          </p>

          <div style={styles.infoBox}>
            <p style={styles.infoTitle}>To enable offline mode:</p>
            <ul style={styles.infoList}>
              <li>• Connect to the internet</li>
              <li>• Sign in to your dashboard</li>
              <li>• Revisit the POS page to sync data</li>
            </ul>
          </div>

          <div style={styles.buttonGroup}>
            <button
              onClick={() => window.location.reload()}
              style={styles.secondaryButton}
            >
              🔄 Check Connection
            </button>
            <button
              onClick={() => (window.location.href = signInPath)}
              style={styles.primaryButton}
            >
              Go to Sign In
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (connectionState === "restored") {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={{ ...styles.iconWrapper, backgroundColor: "#dcfce7" }}>
            <svg
              style={{ ...styles.icon, color: "#16a34a" }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h1 style={{ ...styles.title, color: "#16a34a" }}>
            You&apos;re Back Online!
          </h1>
          <p style={styles.description}>
            Your internet connection has been restored.
          </p>
          <div style={styles.buttonGroup}>
            <button
              onClick={() => window.history.back()}
              style={styles.primaryButton}
            >
              Continue Where You Left Off
            </button>
            <button
              onClick={() => (window.location.href = posPath)}
              style={styles.posButton}
            >
              🛒 Jump to POS
            </button>
            <button
              onClick={() => window.location.reload()}
              style={styles.secondaryButton}
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={{ ...styles.iconWrapper, backgroundColor: "#ffedd5" }}>
          <svg
            style={{ ...styles.icon, color: "#ea580c" }}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414"
            />
          </svg>
        </div>
        <h1 style={styles.title}>You&apos;re Offline</h1>
        <p style={styles.description}>
          It looks like you&apos;ve lost your internet connection.
        </p>

        <div style={styles.infoBox}>
          <p style={styles.infoTitle}>What you can do:</p>
          <ul style={styles.infoList}>
            <li>• Access previously cached pages</li>
            <li>• Use POS with offline mode enabled</li>
            <li>• View saved products and orders</li>
          </ul>
        </div>

        <div style={styles.buttonGroup}>
          <button
            onClick={() => window.location.reload()}
            style={styles.primaryButton}
          >
            🔄 Try Again
          </button>

          <button
            onClick={() => (window.location.href = posPath)}
            style={styles.posButton}
          >
            🛒 Go to POS (Offline Mode)
          </button>

          <button
            onClick={() => (window.location.href = signInPath)}
            style={styles.secondaryButton}
          >
            Sign in to continue
          </button>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0f172a",
    padding: "16px",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  card: {
    width: "100%",
    maxWidth: "400px",
    backgroundColor: "#1e293b",
    borderRadius: "16px",
    padding: "32px",
    textAlign: "center",
    boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
  },
  iconWrapper: {
    width: "64px",
    height: "64px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 16px",
  },
  icon: {
    width: "32px",
    height: "32px",
  },
  title: {
    fontSize: "24px",
    fontWeight: "bold",
    color: "#f1f5f9",
    margin: "0 0 8px",
  },
  description: {
    fontSize: "14px",
    color: "#94a3b8",
    margin: "0 0 24px",
  },
  infoBox: {
    backgroundColor: "#334155",
    borderRadius: "8px",
    padding: "16px",
    marginBottom: "24px",
    textAlign: "left",
  },
  infoTitle: {
    fontWeight: "600",
    color: "#e2e8f0",
    margin: "0 0 8px",
    fontSize: "14px",
  },
  infoList: {
    color: "#94a3b8",
    fontSize: "13px",
    margin: 0,
    padding: 0,
    listStyle: "none",
    lineHeight: "1.8",
  },
  buttonGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  primaryButton: {
    width: "100%",
    padding: "12px 16px",
    backgroundColor: "#3b82f6",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: "500",
    cursor: "pointer",
  },
  posButton: {
    width: "100%",
    padding: "12px 16px",
    backgroundColor: "#10b981",
    color: "white",
    border: "none",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: "500",
    cursor: "pointer",
  },
  secondaryButton: {
    width: "100%",
    padding: "12px 16px",
    backgroundColor: "transparent",
    color: "#94a3b8",
    border: "1px solid #475569",
    borderRadius: "8px",
    fontSize: "14px",
    fontWeight: "500",
    cursor: "pointer",
  },
}
