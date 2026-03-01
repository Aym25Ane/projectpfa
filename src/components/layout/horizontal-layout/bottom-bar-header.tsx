"use client"

import Link from "next/link"
import { useParams } from "next/navigation"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

import { ensureLocalizedPathname } from "@/lib/i18n"

import { LanguageDropdown } from "@/components/language-dropdown"
import { FullscreenToggle } from "@/components/layout/full-screen-toggle"
import { ImpersonationIndicator } from "@/components/layout/impersonation-banner"
import { LiveNotificationDropdown } from "@/components/layout/live-notification-dropdown"
import { ManagerSwitcher } from "@/components/layout/manager-switcher"
import { UserDropdown } from "@/components/layout/user-dropdown"
import { MarocAffiliateLogo } from "@/components/maroc-affiliate-logo"
import { ModeDropdown } from "@/components/mode-dropdown"
import { ToggleMobileSidebar } from "../toggle-mobile-sidebar"

export function BottomBarHeader({
  dictionary,
}: {
  dictionary: DictionaryType
}) {
  const params = useParams()
  const locale = params.lang as LocaleType

  return (
    <div className="container flex h-14 justify-between items-center gap-4">
      <ToggleMobileSidebar />
      <Link
        href={ensureLocalizedPathname("/", locale)}
        className="hidden text-foreground font-black lg:flex"
      >
        <MarocAffiliateLogo
          showTagline={false}
          size="sm"
          tone="auto"
          glow={false}
        />
      </Link>
      <div className="flex gap-2">
        <LiveNotificationDropdown dictionary={dictionary} />
        <FullscreenToggle />
        <ModeDropdown dictionary={dictionary} />
        <LanguageDropdown dictionary={dictionary} />
        <ImpersonationIndicator />
        <ManagerSwitcher dictionary={dictionary} />
        <UserDropdown dictionary={dictionary} locale={locale} />
      </div>
    </div>
  )
}
