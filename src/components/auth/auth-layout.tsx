"use client"

import Image from "next/image"
import { useParams } from "next/navigation"
import {
  MapPin,
  Shield,
  TrendingUp,
  Truck,
  Warehouse,
} from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import type { ComponentProps } from "react"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn } from "@/lib/utils"

import { LanguageDropdown } from "../language-dropdown"
import { MarocAffiliateLogo } from "../maroc-affiliate-logo"

type HeroDictionary = {
  title?: string
  subtitle?: string
  badge?: string
  highlight?: string
  deliveryTime?: string
  deliveryLabel?: string
}

type StatEntry = { value?: string; label?: string } | string | undefined

interface AuthProps extends ComponentProps<"div"> {
  dictionary: DictionaryType
}

/* ─────────────────────────────────────────────
   Main Auth wrapper – fixed viewport, no page scroll
   ───────────────────────────────────────────── */
export function Auth({ className, children, dictionary, ...props }: AuthProps) {
  const params = useParams()
  const locale = params.lang as LocaleType

  return (
    <section
      className={cn(
        "relative flex h-[100dvh] w-full flex-col overflow-hidden lg:flex-row",
        className
      )}
      {...props}
    >
      {/* ── Full‑bleed background (same as hero) ── */}
      <Image
        src="/images/landing-bg.png"
        alt=""
        fill
        priority
        className="pointer-events-none select-none object-cover object-center"
        aria-hidden="true"
      />
      {/* White radial overlay identical to hero */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 20% 25%, rgba(255,255,255,0.52), rgba(255,255,255,0.18) 42%, rgba(255,255,255,0.06) 100%)",
        }}
      />
      {/* Grain texture */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'url("https://grainy-gradients.vercel.app/noise.svg")',
          opacity: 0.03,
        }}
      />

      {/* ── Top bar: logo + language ── */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-3 sm:px-8">
        <MarocAffiliateLogo
          href={ensureLocalizedPathname("/", locale)}
          showTagline={false}
          size="sm"
          tone="auto"
        />
        <LanguageDropdown dictionary={dictionary} />
      </div>

      {/* ── Left: form area — vertically centered, scrolls only if form overflows ── */}
      <div className="relative z-10 flex flex-1 items-center justify-center overflow-y-auto px-5 pt-20 pb-8 sm:px-8 lg:pt-16">
        <div className="w-full max-w-[26rem] rounded-3xl border border-slate-200/60 bg-white/85 p-8 shadow-xl shadow-slate-900/[0.04] backdrop-blur-xl sm:p-10">
          {children}
        </div>
      </div>

      {/* ── Right: showcase panel (hidden on mobile, scrolls independently) ── */}
      <AuthShowcase dictionary={dictionary} />
    </section>
  )
}

/* ─────────────────────────────────────────────
   Showcase side panel — compact, fits viewport
   ───────────────────────────────────────────── */
function AuthShowcase({
  dictionary,
  className,
  ...props
}: { dictionary: DictionaryType } & ComponentProps<"aside">) {
  const hero = (dictionary.landingPage?.hero ?? {}) as HeroDictionary
  const stats = (dictionary.landingPage?.stats ?? {}) as Record<
    string,
    StatEntry
  >

  const formatStat = (
    entry: StatEntry,
    fallbackValue: string,
    fallbackLabel: string
  ) => {
    if (typeof entry === "string") {
      return { value: entry, label: fallbackLabel }
    }
    if (entry && typeof entry === "object") {
      return {
        value: entry.value ?? fallbackValue,
        label: entry.label ?? fallbackLabel,
      }
    }
    return { value: fallbackValue, label: fallbackLabel }
  }

  const statItems = [
    { icon: Warehouse, ...formatStat(stats.warehouses, "3+", "Warehouses") },
    { icon: MapPin, ...formatStat(stats.sellers, "500+", "Active Sellers") },
    {
      icon: TrendingUp,
      ...formatStat(stats.savings, "30-50%", "Delivery Savings"),
    },
    {
      icon: Truck,
      value: hero.deliveryTime ?? "24h",
      label: hero.deliveryLabel ?? "Avg. Delivery",
    },
  ]

  return (
    <aside
      className={cn(
        "relative hidden w-full max-w-md overflow-y-auto lg:flex lg:flex-col xl:max-w-lg",
        className
      )}
      {...props}
    >
      {/* Dark overlay */}
      <div className="absolute inset-0 bg-[#0f1d15]/90 backdrop-blur-sm" />
      <div className="absolute inset-0">
        <div className="absolute -top-20 -right-16 h-72 w-72 rounded-full bg-red-600/25 blur-3xl" />
        <div className="absolute bottom-0 left-[-10%] h-80 w-80 rounded-full bg-green-600/20 blur-3xl" />
      </div>

      <div className="relative z-10 flex w-full flex-1 flex-col justify-center gap-6 p-8 text-white xl:p-12">
        {/* Badge */}
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-green-200">
          <Shield className="h-3.5 w-3.5" />
          {hero.badge ?? "First multi-warehouse platform in Morocco"}
        </span>

        {/* Title + subtitle */}
        <div className="space-y-2">
          <h2 className="text-2xl font-bold leading-tight xl:text-3xl">
            {hero.title ?? "Sell more, ship for less"}
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            {hero.subtitle ??
              "Join Maroc Affiliate to get instant access to a nationwide logistics network, real-time analytics, and stress-free fulfillment."}
          </p>
        </div>

        {/* Stats — compact 2×2 grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {statItems.map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur"
            >
              <Icon className="mb-1.5 h-4 w-4 text-green-300" />
              <div className="text-lg font-bold leading-none">{value}</div>
              <p className="mt-1 text-xs text-slate-400">{label}</p>
            </div>
          ))}
        </div>

        {/* Highlight callout */}
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5">
          <div className="shrink-0 rounded-lg bg-green-600/20 p-2">
            <TrendingUp className="h-4 w-4 text-green-300" />
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            {hero.highlight ??
              "Teams cut delivery costs by up to 50% and ship next-day nationwide."}
          </p>
        </div>
      </div>
    </aside>
  )
}

/* ─────────────────────────────────────────────
   Sub‑components used by SignIn / Register
   ───────────────────────────────────────────── */
export function AuthHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("space-y-2 text-center", className)} {...props} />
  )
}

export function AuthTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "text-2xl font-bold leading-none tracking-tight text-slate-900",
        className
      )}
      {...props}
    />
  )
}

export function AuthDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn("text-sm text-slate-500", className)}
      {...props}
    />
  )
}

export function AuthForm({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mt-6", className)} {...props} />
}

export function AuthFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid gap-6", className)} {...props} />
}
