"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ClipboardList, Home, Package, QrCode, User } from "lucide-react"

import type { DeliveryDictionary } from "./delivery-i18n-provider"

import { cn } from "@/lib/utils"

import { MarocAffiliateLogo } from "@/components/maroc-affiliate-logo"
import { ImpersonationIndicator } from "@/components/layout/impersonation-banner"
import { DeliveryI18nProvider } from "./delivery-i18n-provider"

interface DeliveryLayoutWrapperProps {
  children: React.ReactNode
  locale: string
  dictionary: DeliveryDictionary
}

// Streamlined navigation - 5 key items max for mobile UX
const navItems = [
  {
    href: "/delivery",
    icon: Home,
    labelKey: "home",
  },
  {
    href: "/delivery/assigned",
    icon: ClipboardList,
    labelKey: "myList",
  },
  {
    href: "/delivery/orders",
    icon: Package,
    labelKey: "orders",
  },
  {
    href: "/delivery/scan",
    icon: QrCode,
    labelKey: "scan",
  },
  {
    href: "/delivery/profile",
    icon: User,
    labelKey: "profile",
  },
] as const

export function DeliveryLayoutWrapper({
  children,
  locale,
  dictionary,
}: DeliveryLayoutWrapperProps) {
  const pathname = usePathname()

  const isActive = (href: string) => {
    const fullPath = `/${locale}${href}`
    if (href === "/delivery") {
      return pathname === fullPath
    }
    // Also match /delivery/available and /delivery/orders together
    if (href === "/delivery/orders") {
      return (
        pathname.startsWith(fullPath) ||
        pathname.startsWith(`/${locale}/delivery/available`)
      )
    }
    return pathname.startsWith(fullPath)
  }

  return (
    <DeliveryI18nProvider dictionary={dictionary}>
      <div className="flex min-h-screen w-full flex-col bg-background text-foreground">
        {/* Top Header - Modern App Style */}
        <header className="sticky top-0 z-40 border-b border-border bg-card/80 backdrop-blur-md supports-[backdrop-filter]:bg-card/60">
          <div className="sticky-header-content mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:h-16">
            <Link
              href={`/${locale}/delivery`}
              className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
            >
              <MarocAffiliateLogo
                size="sm"
                glow={false}
                showTagline={false}
                wordmarkClassName="text-base sm:text-lg"
              />
            </Link>
            <div className="flex items-center gap-2">
              <ImpersonationIndicator />
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 bg-muted/20 pb-20">
          <div className="mx-auto w-full max-w-3xl">{children}</div>
        </main>

        {/* Native-style Docked Bottom Navigation with Premium Polish */}
        <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/90 backdrop-blur-xl supports-[backdrop-filter]:bg-card/70">
          <div className="mx-auto flex h-[72px] max-w-3xl items-center justify-around px-2 pb-[env(safe-area-inset-bottom)]">
            {navItems.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={`/${locale}${item.href}`}
                  className="group flex flex-1 flex-col items-center justify-center py-1 transition-all duration-300 ease-in-out focus:outline-none"
                >
                  <div
                    className={cn(
                      "relative flex h-9 w-16 items-center justify-center rounded-2xl transition-all duration-300",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/20 hover:bg-primary/90"
                        : "bg-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                    )}
                  >
                    <item.icon
                      className={cn(
                        "h-5 w-5 transition-transform duration-300",
                        active
                          ? "scale-100 stroke-[2.5px]"
                          : "scale-100 stroke-[2px]"
                      )}
                    />
                  </div>
                  <span
                    className={cn(
                      "mt-1 text-[10px] font-medium leading-none tracking-wide transition-all duration-300",
                      active
                        ? "translate-y-0 font-semibold text-foreground opacity-100"
                        : "translate-y-[1px] text-muted-foreground"
                    )}
                  >
                    {dictionary.navigation[item.labelKey]}
                  </span>
                </Link>
              )
            })}
          </div>
        </nav>
      </div>
    </DeliveryI18nProvider>
  )
}
