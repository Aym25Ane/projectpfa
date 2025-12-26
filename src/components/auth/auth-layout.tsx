"use client"

import { useParams } from "next/navigation"
import {
  MapPin,
  Rocket,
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
  timelineLabel?: string
  highlight?: string
  deliveryTime?: string
  deliveryLabel?: string
}

type StatEntry = { value?: string; label?: string } | string | undefined

type StepsDictionary = Record<string, { title?: string; description?: string }>

interface AuthProps extends ComponentProps<"div"> {
  dictionary: DictionaryType
}

export function Auth({ className, children, dictionary, ...props }: AuthProps) {
  const params = useParams()
  const locale = params.lang as LocaleType

  return (
    <section
      className={cn(
        "container flex h-screen w-full max-w-full flex-col overflow-hidden overflow-x-hidden px-0 md:flex-row",
        className
      )}
      {...props}
    >
      <div className="relative grid flex-1 overflow-hidden overflow-x-hidden">
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 py-2.5">
          <MarocAffiliateLogo
            href={ensureLocalizedPathname("/", locale)}
            showTagline={false}
            size="sm"
            tone="auto"
            className="z-50"
          />
          <LanguageDropdown dictionary={dictionary} />
        </div>
        <div className="max-w-[28rem] w-full m-auto px-6 py-12 space-y-6">
          {children}
        </div>
      </div>
      <AuthShowcase dictionary={dictionary} />
    </section>
  )
}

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
  const howSteps = (dictionary.landingPage?.howItWorks?.steps ??
    {}) as StepsDictionary
  const steps = Object.values(howSteps).slice(0, 3)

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
    {
      icon: Warehouse,
      ...formatStat(stats.warehouses, "3+", "Warehouses"),
    },
    {
      icon: MapPin,
      ...formatStat(stats.sellers, "500+", "Active Sellers"),
    },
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

  const fallbackSteps = [
    {
      title: "Create your account",
      description: "Tell us about your brand and team",
    },
    {
      title: "Stock nearby warehouses",
      description: "Split inventory across Casablanca, Fès, and Marrakech",
    },
    {
      title: "Start fulfilling",
      description: "Automated routing gets orders delivered faster",
    },
  ]

  const journey = steps.length ? steps : fallbackSteps

  return (
    <aside
      className={cn(
        "relative hidden h-full w-full max-w-2xl overflow-y-auto overflow-x-hidden rounded-none bg-slate-950 text-white md:flex",
        className
      )}
      {...props}
    >
      <div className="absolute inset-0">
        <div className="absolute -top-20 -right-16 h-72 w-72 rounded-full bg-violet-600/40 blur-3xl" />
        <div className="absolute bottom-0 left-[-10%] h-80 w-80 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900" />
      </div>
      <div className="relative z-10 flex w-full flex-col gap-10 p-10 lg:p-14">
        <div className="space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-violet-100">
            <Shield className="h-4 w-4" />
            {hero.badge ?? "First multi-warehouse platform in Morocco"}
          </span>
          <h2 className="text-3xl font-semibold leading-tight text-white lg:text-4xl">
            {hero.title ?? "Sell more, ship for less"}
          </h2>
          <p className="text-base text-slate-200">
            {hero.subtitle ??
              "Join Maroc Affiliate to get instant access to a nationwide logistics network, real-time analytics, and stress-free fulfillment."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {statItems.map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
            >
              <Icon className="mb-4 h-5 w-5 text-indigo-200" />
              <div className="text-2xl font-bold">{value}</div>
              <p className="text-sm text-slate-200">{label}</p>
            </div>
          ))}
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/10 p-6 backdrop-blur">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-slate-200">
            <Rocket className="h-4 w-4" />
            {hero.timelineLabel ?? "Go live in days"}
          </div>
          <ul className="mt-5 space-y-5">
            {journey.map((step, index) => (
              <li key={`${step.title}-${index}`} className="flex gap-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 text-base font-semibold">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div>
                  <p className="font-semibold text-white">
                    {step.title ?? fallbackSteps[index]?.title}
                  </p>
                  <p className="text-sm text-slate-200">
                    {step.description ?? fallbackSteps[index]?.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          <div className="rounded-xl bg-white/10 p-3">
            <TrendingUp className="h-6 w-6 text-emerald-300" />
          </div>
          <div>
            <p className="text-sm text-slate-200">
              {hero.highlight ??
                "Teams cut delivery costs by up to 50% and ship next-day nationwide."}
            </p>
          </div>
        </div>
      </div>
    </aside>
  )
}

export function AuthHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("space-y-2 text-center", className)} {...props} />
}

export function AuthTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        "text-2xl font-semibold leading-none tracking-tight",
        className
      )}
      {...props}
    />
  )
}

export function AuthDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p className={cn("text-sm text-muted-foreground", className)} {...props} />
  )
}

export function AuthForm({ className, ...props }: ComponentProps<"div">) {
  return <div className={className} {...props} />
}

export function AuthFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid gap-6", className)} {...props} />
}
