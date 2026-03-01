"use client"

import { useParams } from "next/navigation"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"

import { SidebarTrigger } from "@/components/ui/sidebar"
import { LanguageDropdown } from "@/components/language-dropdown"
import { FullscreenToggle } from "@/components/layout/full-screen-toggle"
import { ImpersonationIndicator } from "@/components/layout/impersonation-banner"
import { LiveNotificationDropdown } from "@/components/layout/live-notification-dropdown"
import { ManagerSwitcher } from "@/components/layout/manager-switcher"
import { UserDropdown } from "@/components/layout/user-dropdown"
import { ModeDropdown } from "@/components/mode-dropdown"
import { ToggleMobileSidebar } from "../toggle-mobile-sidebar"

export function VerticalLayoutHeader({
  dictionary,
}: {
  dictionary: DictionaryType
}) {
  const params = useParams()

  const locale = params.lang as LocaleType

  return (
    <header className="sticky top-0 z-50 w-full bg-background border-b border-sidebar-border">
      <div className="container flex h-14 justify-between items-center gap-4">
        <div className="flex items-center gap-2">
          <ToggleMobileSidebar />
          <SidebarTrigger className="hidden lg:flex" />
        </div>
        <div className="flex items-center justify-end gap-2">
          <LiveNotificationDropdown dictionary={dictionary} />
          <FullscreenToggle />
          <ModeDropdown dictionary={dictionary} />
          <LanguageDropdown dictionary={dictionary} />
          <ImpersonationIndicator />
          <ManagerSwitcher dictionary={dictionary} />
          <UserDropdown dictionary={dictionary} locale={locale} />
        </div>
      </div>
    </header>
  )
}
