"use client"

import Image from "next/image"
import Link from "next/link"

import type { HTMLAttributes } from "react"

import { cn } from "@/lib/utils"

export type LogoSize = "sm" | "md" | "lg"
export type LogoTone = "auto" | "light" | "dark"

export interface MarocAffiliateLogoProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "color"> {
  href?: string
  label?: string
  /** Show the full wordmark logo (images/logo.png). When false, show only the icon (images/logo-icon.png). */
  showWordmark?: boolean
  showTagline?: boolean
  tagline?: string
  size?: LogoSize
  tone?: LogoTone
  glow?: boolean
  wordmarkClassName?: string
  markClassName?: string
}

const FULL_HEIGHTS: Record<LogoSize, number> = {
  sm: 36,
  md: 44,
  lg: 56,
}

const ICON_SIZES: Record<LogoSize, number> = {
  sm: 32,
  md: 40,
  lg: 52,
}

export function MarocAffiliateLogo({
  href,
  label = "Maroc Affiliate",
  showWordmark = true,
  size = "md",
  tone: _tone = "auto",
  glow: _glow = true,
  className,
  wordmarkClassName,
  markClassName,
  // consume unused props so they don't spread to the DOM
  showTagline: _showTagline,
  tagline: _tagline,
  ...props
}: MarocAffiliateLogoProps) {
  const height = showWordmark ? FULL_HEIGHTS[size] : ICON_SIZES[size]
  // Keep a sensible width ratio: full logo is ~3.4:1, icon is 1:1
  const width = showWordmark ? Math.round(height * 3.4) : height

  const img = (
    <Image
      src={showWordmark ? "/images/logo.png" : "/images/icon.ico"}
      alt={label}
      width={width}
      height={height}
      priority
      unoptimized
      className={cn(
        "h-auto shrink-0 object-contain",
        showWordmark ? wordmarkClassName : markClassName
      )}
      style={{ maxHeight: height }}
    />
  )

  const content = (
    <span
      className={cn("inline-flex items-center", className)}
      {...props}
    >
      {img}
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
