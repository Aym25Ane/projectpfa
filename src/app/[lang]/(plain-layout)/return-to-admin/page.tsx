"use client"

import * as React from "react"
import Link from "next/link"
import { signIn } from "next-auth/react"
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function ReturnToAdminPage() {
  const [status, setStatus] = React.useState<
    "checking" | "returning" | "success" | "error"
  >("checking")
  const [error, setError] = React.useState<string | null>(null)
  const [adminName, setAdminName] = React.useState<string | null>(null)

  React.useEffect(() => {
    async function returnToAdmin() {
      try {
        // Get the return token from localStorage
        const returnToken = localStorage.getItem("impersonation-return-token")

        if (!returnToken) {
          throw new Error("No return token found. Please sign in normally.")
        }

        // Validate the return token
        const response = await fetch(
          `/api/admin/impersonate/return?token=${encodeURIComponent(returnToken)}`
        )

        if (!response.ok) {
          const errorData = await response.json()
          // Clear invalid token
          localStorage.removeItem("impersonation-return-token")
          throw new Error(errorData.error || "Invalid return token")
        }

        const data = await response.json()
        setAdminName(data.admin.name)
        setStatus("returning")

        // Sign in as the admin
        const result = await signIn("return-to-admin", {
          adminId: data.admin.id,
          redirect: false,
        })

        if (result?.error) {
          throw new Error(result.error)
        }

        // Clear the return token and impersonation data
        localStorage.removeItem("impersonation-return-token")
        sessionStorage.removeItem("impersonation")

        setStatus("success")

        // Redirect to the users table
        const currentLocale = window.location.pathname.split("/")[1] || "en"
        setTimeout(() => {
          window.location.href = `/${currentLocale}/dashboards/admin/users`
        }, 1000)
      } catch (err) {
        console.error("Return to admin error:", err)
        setStatus("error")
        setError(err instanceof Error ? err.message : "An error occurred")
      }
    }

    returnToAdmin()
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="flex items-center justify-center gap-2">
            <ShieldAlert className="h-6 w-6 text-blue-500" />
            Return to Admin
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === "checking" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-muted-foreground">
                Checking return credentials...
              </p>
            </div>
          )}

          {status === "returning" && adminName && (
            <div className="flex flex-col items-center gap-4 py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <div className="text-center">
                <p className="font-medium">Restoring admin session...</p>
                <p className="text-lg font-semibold">{adminName}</p>
              </div>
            </div>
          )}

          {status === "success" && (
            <div className="flex flex-col items-center gap-4 py-8">
              <ShieldCheck className="h-12 w-12 text-green-500" />
              <div className="text-center">
                <p className="font-medium text-green-600">
                  Welcome back, Admin!
                </p>
                <p className="text-sm text-muted-foreground">
                  Redirecting to users table...
                </p>
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-4">
              <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Return Failed</AlertTitle>
                <AlertDescription>
                  {error || "An unexpected error occurred"}
                </AlertDescription>
              </Alert>
              <div className="text-center">
                <Link
                  href="/sign-in"
                  className="text-sm text-primary hover:underline"
                >
                  Sign in manually
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
