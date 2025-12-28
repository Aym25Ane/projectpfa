"use client"

import { useSession } from "next-auth/react"
import { ArrowLeft, ShieldAlert } from "lucide-react"

import { Button } from "@/components/ui/button"

export function ImpersonationBanner() {
  const { data: session } = useSession()

  // Check session for impersonation info (set by NextAuth JWT)
  const isImpersonating = !!session?.impersonatedBy
  const impersonatedBy = session?.impersonatedBy
  const currentUser = session?.user

  // Only show if impersonation is active
  if (!isImpersonating || !currentUser) {
    return null
  }

  const handleReturnToAdmin = () => {
    // Navigate to the return-to-admin page which will restore the admin session
    window.location.href = "/en/return-to-admin"
  }

  return (
    <div className="sticky top-0 left-0 right-0 z-[50] bg-amber-500 text-amber-950 px-4 py-1.5 shadow-md">
      <div className="container mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm">
          <ShieldAlert className="h-4 w-4 flex-shrink-0" />
          <span className="font-medium">Impersonation Mode</span>
          <span className="hidden sm:inline">
            — Logged in as <strong>{currentUser.name}</strong>
          </span>
          {impersonatedBy && (
            <span className="hidden md:inline opacity-75">
              | By admin: {impersonatedBy.email}
            </span>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleReturnToAdmin}
          className="hover:bg-amber-600 text-amber-950 h-7 px-2"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">Back to Admin</span>
          <span className="sm:hidden">Back</span>
        </Button>
      </div>
    </div>
  )
}
