"use client"

import { useEffect } from "react"
import { signOut } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function ClearSessionPage() {
  const clearEverything = async () => {
    try {
      // Clear localStorage
      if (typeof window !== "undefined") {
        localStorage.clear()
        sessionStorage.clear()
        
        // Clear cookies manually
        document.cookie.split(";").forEach((c) => {
          const eqPos = c.indexOf("=")
          const name = eqPos > -1 ? c.substr(0, eqPos) : c
          document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;"
          document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname + ";"
        })
      }
      
      // Sign out from NextAuth
      await signOut({ 
        callbackUrl: "/en/auth/sign-in",
        redirect: false 
      })
      
      // Force reload
      window.location.href = "/en/auth/sign-in"
    } catch (error) {
      console.error("Error clearing session:", error)
      // Force reload anyway
      window.location.href = "/en/auth/sign-in"
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center">Clear Session</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground text-center">
            This will clear all browser data and log you out completely.
          </p>
          <Button 
            onClick={clearEverything}
            className="w-full"
            variant="destructive"
          >
            Clear Everything & Logout
          </Button>
          <div className="text-xs text-center text-muted-foreground">
            <p>After clearing, use these credentials:</p>
            <p className="font-mono">admin@example.com</p>
            <p className="font-mono">password123</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
