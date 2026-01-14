"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ClipboardList, Home, Package, QrCode, User } from "lucide-react"

import { cn } from "@/lib/utils"

interface DeliveryLayoutWrapperProps {
  children: React.ReactNode
  locale: string
}

// Streamlined navigation - 5 key items max for mobile UX
const navItems = [
  {
    href: "/delivery",
    icon: Home,
    label: "Home",
  },
  {
    href: "/delivery/assigned",
    icon: ClipboardList,
    label: "My List",
  },
  {
    href: "/delivery/orders",
    icon: Package,
    label: "Orders",
  },
  {
    href: "/delivery/scan",
    icon: QrCode,
    label: "Scan",
  },
  {
    href: "/delivery/profile",
    icon: User,
    label: "Profile",
  },
]

export function DeliveryLayoutWrapper({
  children,
  locale,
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
    <div className="flex min-h-screen flex-col bg-slate-50/50 w-full">
      {/* Top Header - Modern App Style */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:h-16 sticky-header-content">
          <Link
            href={`/${locale}/delivery`}
            className="flex items-center gap-2.5 transition-opacity hover:opacity-80"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary shadow-sm ring-1 ring-primary/10">
              <ClipboardList className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Maroc Affiliate
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {/* Contextual actions could go here */}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 pb-20">
        <div className="mx-auto w-full max-w-3xl">{children}</div>
      </main>

      {/* Native-style Docked Bottom Navigation with Premium Polish */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200/50 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60 dark:border-slate-800/50">
        <div className="mx-auto flex h-[72px] max-w-3xl items-center justify-around pb-[env(safe-area-inset-bottom)] px-2">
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
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground bg-transparent"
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
                      ? "text-foreground font-semibold translate-y-0 opacity-100"
                      : "text-muted-foreground translate-y-[1px]"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
