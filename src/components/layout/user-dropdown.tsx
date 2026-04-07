"use client"

import { useState } from "react"
import Link from "next/link"
import { signOut, useSession } from "next-auth/react"
import { Loader2, LogOut, User, UserCog } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { getInitials } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export function UserDropdown({
  dictionary,
  locale,
}: {
  dictionary: DictionaryType
  locale: LocaleType
}) {
  const { data: session } = useSession()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [isOpen, setIsOpen] = useState(false)

  if (!session?.user) {
    return null // User not authenticated
  }

  const user = session.user
  const userDisplayName = user.name || "User"
  const userAvatar = user.avatar || "/images/avatars/male-01.svg"

  // Determine the appropriate dashboard prefix based on user permissions
  const getDashboardPrefix = () => {
    const dashboards = session.dashboards
    if (dashboards?.admin) return "/dashboards/admin"
    if (dashboards?.seller) return "/dashboards/seller"
    if (dashboards?.warehouse) return "/dashboards/warehouse"
    // Fallback to account pages if no dashboard access
    return "/pages/account"
  }

  const dashboardPrefix = getDashboardPrefix()

  const handleLogout = async () => {
    setIsLoggingOut(true)

    // Clear any callback URLs from browser history
    if (typeof window !== "undefined") {
      window.history.replaceState(
        {},
        "",
        `${ensureLocalizedPathname("/sign-in", locale)}`
      )
    }

    try {
      // Clear seller cache before signing out to prevent flash of cached data
      await fetch("/api/auth/clear-cache", { method: "POST" })

      await signOut({
        callbackUrl: `${ensureLocalizedPathname("/sign-in", locale)}`,
        redirect: true,
      })
    } catch (error) {
      console.error("Logout error:", error)
      setIsLoggingOut(false) // Reset on error
    }
  }
  return (
    <DropdownMenu
      open={isOpen || isLoggingOut}
      onOpenChange={(open) => {
        // Prevent closing during logout
        if (isLoggingOut) return
        setIsOpen(open)
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="rounded-lg"
          aria-label="User"
        >
          <Avatar className="size-9">
            <AvatarImage src={userAvatar} alt="" />
            <AvatarFallback className="bg-transparent">
              {getInitials(userDisplayName)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent forceMount className="relative">
        {/* Loading overlay during logout */}
        {isLoggingOut && (
          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 flex items-center justify-center rounded-md">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Signing out...
            </div>
          </div>
        )}

        <DropdownMenuLabel className="flex gap-2">
          <Avatar>
            <AvatarImage src={userAvatar} alt="Avatar" />
            <AvatarFallback className="bg-transparent">
              {getInitials(userDisplayName)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col overflow-hidden">
            <p className="text-sm font-medium truncate">{userDisplayName}</p>
            <p className="text-xs text-muted-foreground font-semibold truncate">
              {user.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup className="max-w-48">
          <DropdownMenuItem asChild>
            <Link
              href={ensureLocalizedPathname(
                `${dashboardPrefix}/profile`,
                locale
              )}
            >
              <User className="me-2 size-4" />
              {dictionary.navigation.userNav.profile}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link
              href={ensureLocalizedPathname(
                `${dashboardPrefix}/settings`,
                locale
              )}
            >
              <UserCog className="me-2 size-4" />
              {dictionary.navigation.userNav.settings}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="cursor-pointer"
        >
          {isLoggingOut ? (
            <Loader2 className="me-2 size-4 animate-spin" />
          ) : (
            <LogOut className="me-2 size-4" />
          )}
          {isLoggingOut
            ? "Signing out..."
            : dictionary.navigation.userNav.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
