"use client"

import type * as React from "react"

import { cn } from "@/lib/utils"

interface ContentCoverPlaceholderProps {
  imageUrl?: string | null
  alt?: string
  seed: string
  tint?: string | null
  className?: string
  rounded?: string
}

function pick(seed: string, mod: number) {
  let hash = 0

  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }

  return hash % mod
}

const palettes: Array<[string, string]> = [
  ["oklch(0.72 0.14 260)", "oklch(0.55 0.2 320)"],
  ["oklch(0.78 0.14 195)", "oklch(0.55 0.18 250)"],
  ["oklch(0.82 0.13 80)", "oklch(0.6 0.18 25)"],
  ["oklch(0.78 0.15 165)", "oklch(0.5 0.16 220)"],
  ["oklch(0.8 0.14 50)", "oklch(0.55 0.2 350)"],
  ["oklch(0.74 0.14 295)", "oklch(0.5 0.18 200)"],
]

export function ContentCoverPlaceholder({
  imageUrl,
  alt = "",
  seed,
  tint,
  className,
  rounded = "rounded-md",
}: ContentCoverPlaceholderProps) {
  if (imageUrl) {
    return (
      <div className={cn("relative overflow-hidden", rounded, className)}>
        <img src={imageUrl} alt={alt} className="h-full w-full object-cover" />
      </div>
    )
  }

  const [from, to] = palettes[pick(seed, palettes.length)]
  const style: React.CSSProperties = {
    ["--cover-from" as string]: tint ?? from,
    ["--cover-to" as string]: to,
  }

  return (
    <div
      style={style}
      aria-hidden
      className={cn(
        "relative overflow-hidden cover-gradient cover-grain",
        rounded,
        className
      )}
    >
      <div className="absolute -left-6 -top-6 size-24 rounded-full bg-white/15 blur-xl" />
      <div className="absolute -bottom-8 -right-4 size-28 rounded-full bg-black/20 blur-2xl" />
      <svg
        className="absolute inset-0 size-full opacity-20"
        viewBox="0 0 200 120"
        preserveAspectRatio="none"
      >
        <path
          d="M0 90 Q 50 60 100 80 T 200 70 V120 H0 Z"
          fill="white"
          fillOpacity="0.15"
        />
        <path
          d="M0 100 Q 60 80 120 95 T 200 90 V120 H0 Z"
          fill="black"
          fillOpacity="0.15"
        />
      </svg>
    </div>
  )
}
