"use client"

import { useSession } from "next-auth/react"
import { ArrowLeft, ShieldAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

/**
 * Compact impersonation indicator for the navbar.
 * Shows a shield icon button with a tooltip when impersonation is active.
 * Clicking returns to the admin account.
 */
export function ImpersonationIndicator() {
  const { data: session } = useSession()

  const isImpersonating = !!session?.impersonatedBy
  const impersonatedBy = session?.impersonatedBy
  const currentUser = session?.user

  if (!isImpersonating || !currentUser) {
    return null
  }

  const handleReturnToAdmin = () => {
    const currentLocale = window.location.pathname.split("/")[1] || "en"
    window.location.href = `/${currentLocale}/return-to-admin`
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={handleReturnToAdmin}
          className="rounded-lg gap-1.5 border-amber-500/50 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300"
        >
          <ShieldAlert className="size-4" />
          <span className="hidden sm:inline text-xs font-medium max-w-24 truncate">
            {currentUser.name}
          </span>
          <ArrowLeft className="size-3.5" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-64">
        <p className="font-semibold">Impersonation Mode</p>
        <p className="text-xs text-muted-foreground">
          Logged in as <strong>{currentUser.name}</strong>
        </p>
        {impersonatedBy && (
          <p className="text-xs text-muted-foreground">
            By admin: {impersonatedBy.email}
          </p>
        )}
        <p className="text-xs mt-1">Click to return to admin</p>
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * @deprecated Use ImpersonationIndicator in the navbar instead.
 */
export function ImpersonationBanner() {
  return null
}
