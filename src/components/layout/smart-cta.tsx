"use client"

import Link from "next/link"
import { useSession } from "next-auth/react"
import { ArrowRight, Sparkles } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

import { getUserDashboardUrl } from "@/lib/dashboard-redirect"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Button } from "@/components/ui/button"

interface SmartCTAProps {
  dictionary: DictionaryType
  locale: LocaleType
}

export function SmartCTA({ dictionary, locale }: SmartCTAProps) {
  const { data: session, status } = useSession()
  const landingTexts = dictionary.landingPage

  // Loading state
  if (status === "loading") {
    return (
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center items-center w-full max-w-md sm:max-w-none mx-auto px-4 sm:px-0">
        <div className="w-full sm:w-48 h-12 bg-muted animate-pulse rounded-xl" />
        <div className="w-full sm:w-48 h-12 bg-muted animate-pulse rounded-xl" />
      </div>
    )
  }

  // User is authenticated - show dashboard link
  if (session?.user) {
    const primaryDashboardUrl = getUserDashboardUrl(session)

    return (
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center items-center w-full max-w-md sm:max-w-none mx-auto px-4 sm:px-0">
        {primaryDashboardUrl ? (
          <Button
            size="lg"
            className="group bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-2xl hover:shadow-3xl transition-all duration-500 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
          >
            <Link
              href={ensureLocalizedPathname(primaryDashboardUrl, locale)}
              className="flex items-center justify-center w-full"
            >
              <span>Go to Dashboard</span>
              <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:translate-x-1 transition-transform duration-300" />
            </Link>
          </Button>
        ) : (
          <Button
            size="lg"
            className="group bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-2xl hover:shadow-3xl transition-all duration-500 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
          >
            <Link
              href={ensureLocalizedPathname("/dashboards", locale)}
              className="flex items-center justify-center w-full"
            >
              <span>Access Dashboard</span>
              <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:translate-x-1 transition-transform duration-300" />
            </Link>
          </Button>
        )}

        <Button
          variant="outline"
          size="lg"
          className="group border-2 border-primary/20 hover:border-primary/40 bg-card/50 backdrop-blur-sm hover:bg-card/80 transition-all duration-300 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
        >
          <span>{landingTexts.cta.watchDemo}</span>
          <Sparkles className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:rotate-12 transition-transform duration-300" />
        </Button>
      </div>
    )
  }

  // User is not authenticated - show sign up/demo CTAs
  return (
    <div className="flex flex-col sm:flex-row gap-4 sm:gap-6 justify-center items-center w-full max-w-md sm:max-w-none mx-auto px-4 sm:px-0">
      <Button
        size="lg"
        className="group bg-gradient-to-r from-primary to-secondary hover:from-primary/90 hover:to-secondary/90 shadow-2xl hover:shadow-3xl transition-all duration-500 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
      >
        <Link
          href={ensureLocalizedPathname("/register", locale)}
          className="flex items-center justify-center w-full"
        >
          <span>{landingTexts.cta.startJourney}</span>
          <ArrowRight className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:translate-x-1 transition-transform duration-300" />
        </Link>
      </Button>

      <Button
        variant="outline"
        size="lg"
        className="group border-2 border-primary/20 hover:border-primary/40 bg-card/50 backdrop-blur-sm hover:bg-card/80 transition-all duration-300 text-sm sm:text-base lg:text-lg px-6 sm:px-8 py-4 sm:py-6 rounded-xl sm:rounded-2xl w-full sm:w-auto min-h-[48px]"
      >
        <span>{landingTexts.cta.watchDemo}</span>
        <Sparkles className="ml-2 h-4 w-4 sm:h-5 sm:w-5 group-hover:rotate-12 transition-transform duration-300" />
      </Button>
    </div>
  )
}
