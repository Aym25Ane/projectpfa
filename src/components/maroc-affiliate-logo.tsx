"use client"

import { useId } from "react"
import Link from "next/link"

import type { HTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export type LogoSize = "sm" | "md" | "lg"
export type LogoTone = "auto" | "light" | "dark"

export interface MarocAffiliateLogoProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "color"> {
  href?: string
  label?: string
  showWordmark?: boolean
  showTagline?: boolean
  tagline?: string
  size?: LogoSize
  tone?: LogoTone
  glow?: boolean
  wordmarkClassName?: string
  markClassName?: string
}

const MARK_SIZES: Record<LogoSize, string> = {
  sm: "h-9 w-9",
  md: "h-11 w-11",
  lg: "h-14 w-14",
}

const TITLE_SIZES: Record<LogoSize, string> = {
  sm: "text-lg",
  md: "text-xl",
  lg: "text-2xl",
}

const TAGLINE_SIZES: Record<LogoSize, string> = {
  sm: "text-[0.6rem]",
  md: "text-xs",
  lg: "text-sm",
}

export function MarocAffiliateLogo({
  href,
  label = "Maroc Affiliate",
  showWordmark = true,
  showTagline = false,
  tagline = "Fulfillment Network",
  size = "md",
  tone = "auto",
  glow = true,
  className,
  wordmarkClassName,
  markClassName,
  ...props
}: MarocAffiliateLogoProps) {
  const gradientId = useId()

  const mark = (
    <svg
      viewBox="0 0 64 64"
      role="presentation"
      aria-hidden="true"
      className={cn(
        "shrink-0 rounded-[1.35rem] transition-all duration-300 group-hover/logo:-translate-y-0.5 group-focus-visible/logo:-translate-y-0.5",
        MARK_SIZES[size],
        glow && "shadow-lg shadow-indigo-500/30",
        markClassName
      )}
    >
      <defs>
        <linearGradient
          id={`${gradientId}-bg`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="50%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient
          id={`${gradientId}-glow`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="0%"
        >
          <stop offset="0%" stopColor="#a5b4fc" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#c084fc" stopOpacity="0.5" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${gradientId}-bg)`} />
      <path
        d="M16 44V18h9.5l6.5 8.5L38.5 18H48v26h-6.5V32.5L32 43 22.5 32.5V44z"
        fill="white"
        fillOpacity="0.96"
      />
      <path
        d="M19 46h26c4.971 0 9 4.029 9 9v3H10v-3c0-4.971 4.029-9 9-9z"
        fill={`url(#${gradientId}-glow)`}
        fillOpacity="0.8"
      />
      <rect
        x="15"
        y="22"
        width="6"
        height="10"
        rx="3"
        fill="white"
        fillOpacity="0.65"
      />
      <rect
        x="43"
        y="22"
        width="6"
        height="10"
        rx="3"
        fill="white"
        fillOpacity="0.65"
      />
      <circle cx="23" cy="18" r="2" fill="#fef9c3" fillOpacity="0.8" />
      <circle cx="41" cy="18" r="2" fill="#fef3c7" fillOpacity="0.8" />
    </svg>
  )

  const toneClasses: Record<LogoTone, string> = {
    auto: "text-slate-900 dark:text-white",
    light: "text-slate-900",
    dark: "text-white",
  }

  const accentToneClasses: Record<LogoTone, string> = {
    auto: "text-indigo-600 dark:text-indigo-200",
    light: "text-indigo-600",
    dark: "text-indigo-200",
  }

  const wordmark = showWordmark && (
    <span className={cn("flex flex-col leading-tight", wordmarkClassName)}>
      <span
        className={cn(
          "text-[0.65rem] font-semibold uppercase tracking-[0.5em] text-indigo-500 dark:text-indigo-200",
          size === "lg" && "text-xs"
        )}
      >
        MAROC
      </span>
      <span
        className={cn(
          "font-black tracking-tight",
          TITLE_SIZES[size],
          toneClasses[tone]
        )}
      >
        <span className="me-1">Affiliate</span>
        <span className={cn("text-sm font-semibold", accentToneClasses[tone])}>
          Network
        </span>
      </span>
      {showTagline && (
        <span
          className={cn(
            "mt-1 font-medium text-slate-500 dark:text-slate-300",
            TAGLINE_SIZES[size]
          )}
        >
          {tagline}
        </span>
      )}
    </span>
  )

  const content = (
    <span
      className={cn(
        "group/logo inline-flex items-center gap-3",
        size === "sm" && "gap-2",
        className
      )}
      {...props}
    >
      {mark}
      {wordmark}
    </span>
  )

  if (href) {
    return (
      <Link href={href} aria-label={label} className="inline-flex">
        {content}
      </Link>
    )
  }

  return (
    <div role="img" aria-label={label} className="inline-flex">
      {content}
    </div>
  )
}
