"use client"

import Link from "next/link"
import { useSession } from "next-auth/react"
import { ArrowRight, ChevronDown } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import { getUserDashboardUrl, getUserAvailableDashboards } from "@/lib/dashboard-redirect"

import { Button } from "@/components/ui/button"
import { UserDropdown } from "@/components/layout/user-dropdown"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface SmartNavigationProps {
  dictionary: DictionaryType
  locale: any
}

export function SmartNavigation({ dictionary, locale }: SmartNavigationProps) {
  const { data: session, status } = useSession()

  // Loading state
  if (status === "loading") {
    return (
      <div className="flex items-center space-x-3">
        <div className="w-8 h-8 rounded-lg bg-muted animate-pulse" />
        <div className="w-20 h-8 rounded bg-muted animate-pulse" />
      </div>
    )
  }

  // User is authenticated
  if (session?.user) {
    const primaryDashboardUrl = getUserDashboardUrl(session)
    const availableDashboards = getUserAvailableDashboards(session)

    return (
      <div className="flex items-center space-x-3">
        {/* Primary Dashboard Button */}
        {primaryDashboardUrl && (
          <Link href={primaryDashboardUrl}>
            <Button
              size="sm"
              className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-lg hover:shadow-xl transition-all duration-300"
            >
              Go to Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        )}

        {/* Multiple Dashboards Dropdown */}
        {availableDashboards.length > 1 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="hover:bg-primary/10">
                All Dashboards
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {availableDashboards.map((dashboard) => (
                <DropdownMenuItem key={dashboard.type} asChild>
                  <Link href={dashboard.url} className="cursor-pointer">
                    {dashboard.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* User Dropdown */}
        <UserDropdown dictionary={dictionary} locale={locale} />
      </div>
    )
  }

  // User is not authenticated - show sign in/up buttons
  return (
    <div className="flex items-center space-x-3">
      <Link href="/sign-in">
        <Button variant="ghost" size="sm" className="hover:bg-primary/10 transition-all duration-300">
          {dictionary.landingPage.cta.signIn}
        </Button>
      </Link>
      <Link href="/sign-up">
        <Button
          size="sm"
          className="bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-lg hover:shadow-xl transition-all duration-300"
        >
          {dictionary.landingPage.cta.signUp}
        </Button>
      </Link>
    </div>
  )
}
