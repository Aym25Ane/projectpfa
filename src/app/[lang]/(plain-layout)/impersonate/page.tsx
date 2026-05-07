"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import { signIn } from "next-auth/react"
import { Loader2, ShieldAlert, UserCheck } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface ImpersonationData {
  token: string
  returnToken: string
  defaultDashboard: string
  dashboards: {
    admin: boolean
    seller: boolean
    warehouse: boolean
    delivery: boolean
  }
  user: {
    id: string
    email: string
    name: string
    avatar: string
  }
  impersonatedBy: {
    id: string
    email: string
  }
}

export default function ImpersonatePage() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")

  // Get current locale from URL path
  const currentLocale = React.useMemo(
    () =>
      typeof window !== "undefined"
        ? window.location.pathname.split("/")[1] || "en"
        : "en",
    []
  )

  const [status, setStatus] = React.useState<
    "validating" | "signing-in" | "success" | "error"
  >("validating")
  const [error, setError] = React.useState<string | null>(null)
  const [targetUser, setTargetUser] = React.useState<{
    name: string
    email: string
  } | null>(null)

  React.useEffect(() => {
    if (!token) {
      setStatus("error")
      setError("No impersonation token provided")
      return
    }

    async function validateAndSignIn() {
      try {
        // Validate the token and get user info
        const response = await fetch(
          `/api/admin/impersonate?token=${encodeURIComponent(token!)}&locale=${currentLocale}`
        )

        if (!response.ok) {
          const data = await response.json()
          throw new Error(data.error || "Failed to validate token")
        }

        const data: ImpersonationData = await response.json()
        setTargetUser({ name: data.user.name, email: data.user.email })
        setStatus("signing-in")

        // Actually sign in as the impersonated user using NextAuth
        // This creates a real session as the target user
        const result = await signIn("impersonation", {
          userId: data.user.id,
          impersonatedById: data.impersonatedBy.id,
          impersonatedByEmail: data.impersonatedBy.email,
          redirect: false,
        })

        if (result?.error) {
          throw new Error(result.error)
        }

        // Store return token in localStorage (persists across tabs/sessions)
        // This allows the admin to return to their account later
        localStorage.setItem("impersonation-return-token", data.returnToken)

        // Store minimal impersonation info for the banner
        sessionStorage.setItem(
          "impersonation",
          JSON.stringify({
            active: true,
            user: data.user,
            impersonatedBy: data.impersonatedBy,
            defaultDashboard: data.defaultDashboard,
          })
        )

        setStatus("success")

        // Redirect to the user's dashboard
        setTimeout(() => {
          window.location.href = data.defaultDashboard
        }, 1000)
      } catch (err) {
        console.error("Impersonation error:", err)
        setStatus("error")
        setError(err instanceof Error ? err.message : "An error occurred")
      }
    }

    validateAndSignIn()
  }, [currentLocale, token])

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2">
            <ShieldAlert className="h-6 w-6 text-amber-500" />
            Admin Impersonation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === "validating" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">
                Validating impersonation token...
              </p>
            </div>
          )}

          {status === "signing-in" && targetUser && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <div className="text-center">
                <p className="font-medium">Signing in as:</p>
                <p className="text-lg font-semibold">{targetUser.name}</p>
                <p className="text-sm text-muted-foreground">
                  {targetUser.email}
                </p>
              </div>
            </div>
          )}

          {status === "success" && targetUser && (
            <div className="flex flex-col items-center gap-4 py-8">
              <UserCheck className="h-12 w-12 text-green-500" />
              <div className="text-center">
                <p className="font-medium text-green-600">Now signed in as:</p>
                <p className="text-lg font-semibold">{targetUser.name}</p>
                <p className="text-sm text-muted-foreground">
                  Redirecting to dashboard...
                </p>
              </div>
            </div>
          )}

          {status === "error" && (
            <Alert variant="destructive">
              <ShieldAlert className="h-4 w-4" />
              <AlertTitle>Impersonation Failed</AlertTitle>
              <AlertDescription>
                {error || "An unexpected error occurred"}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
