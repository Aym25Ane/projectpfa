"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react"

import type {
  SellerContentBanner,
  SellerContentHubDictionary,
} from "../_lib/types"

interface ContentBannersProps {
  banners: SellerContentBanner[]
  dictionary: SellerContentHubDictionary["banner"]
}

const MAX_BANNERS = 3
const AUTO_SLIDE_MS = 5000

function isValidHex(value: string | null | undefined): value is string {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value)
}

function getReadableTextColor(
  backgroundColor: string | null
): string | undefined {
  if (!isValidHex(backgroundColor)) {
    return undefined
  }

  const normalized = backgroundColor.slice(1)
  const red = Number.parseInt(normalized.slice(0, 2), 16)
  const green = Number.parseInt(normalized.slice(2, 4), 16)
  const blue = Number.parseInt(normalized.slice(4, 6), 16)
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000

  return brightness >= 160 ? "#111827" : "#F9FAFB"
}

export function ContentBanners({ banners, dictionary }: ContentBannersProps) {
  const initialBanners = React.useMemo(
    () => banners.slice(0, MAX_BANNERS),
    [banners]
  )
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [isHovered, setIsHovered] = React.useState(false)
  const visibleBanners = initialBanners

  const hasMultipleBanners = visibleBanners.length > 1

  React.useEffect(() => {
    if (visibleBanners.length === 0) {
      return
    }

    if (activeIndex >= visibleBanners.length) {
      setActiveIndex(0)
    }
  }, [activeIndex, visibleBanners.length])

  React.useEffect(() => {
    if (!hasMultipleBanners || isHovered) {
      return
    }

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % visibleBanners.length)
    }, AUTO_SLIDE_MS)

    return () => window.clearInterval(timer)
  }, [hasMultipleBanners, isHovered, visibleBanners.length])

  const goToPrevious = React.useCallback(() => {
    if (!hasMultipleBanners) {
      return
    }

    setActiveIndex((current) =>
      current === 0 ? visibleBanners.length - 1 : current - 1
    )
  }, [hasMultipleBanners, visibleBanners.length])

  const goToNext = React.useCallback(() => {
    if (!hasMultipleBanners) {
      return
    }

    setActiveIndex((current) => (current + 1) % visibleBanners.length)
  }, [hasMultipleBanners, visibleBanners.length])

  if (visibleBanners.length === 0) {
    return null
  }

  const activeBanner = visibleBanners[activeIndex]
  const textColor = isValidHex(activeBanner.textColor)
    ? activeBanner.textColor
    : activeBanner.imageUrl
      ? "#F9FAFB"
      : getReadableTextColor(activeBanner.backgroundColor)

  return (
    <section
      aria-label={dictionary.regionLabel}
      className="animate-in fade-in-0 slide-in-from-top-1 duration-300"
    >
      <div
        className="group relative overflow-hidden rounded-2xl border border-border/60 shadow-[0_1px_0_0_color-mix(in_oklab,var(--color-foreground)_4%,transparent)]"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{ color: textColor ?? "hsl(var(--card-foreground))" }}
      >
        <article
          className="relative isolate min-h-[14.5rem] sm:min-h-[18rem]"
          style={{
            backgroundColor: isValidHex(activeBanner.backgroundColor)
              ? activeBanner.backgroundColor
              : "hsl(var(--card))",
            color: textColor,
          }}
        >
          {activeBanner.imageUrl ? (
            <>
              <img
                src={activeBanner.imageUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-black/35" />
            </>
          ) : null}

          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -left-10 -top-16 size-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-20 -right-16 size-72 rounded-full bg-black/25 blur-3xl" />
            <svg
              className="absolute inset-0 size-full opacity-[0.16]"
              viewBox="0 0 600 200"
              preserveAspectRatio="none"
            >
              <defs>
                <pattern
                  id={`banner-grid-${activeBanner.id}`}
                  width="24"
                  height="24"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M24 0 H0 V24"
                    stroke="currentColor"
                    strokeWidth="0.7"
                    fill="none"
                  />
                </pattern>
              </defs>
              <rect
                width="100%"
                height="100%"
                fill={`url(#banner-grid-${activeBanner.id})`}
              />
            </svg>
          </div>

          <div className="relative flex min-h-[14.5rem] flex-col justify-between gap-6 px-5 py-6 sm:min-h-[18rem] sm:px-7 sm:py-7">
            <div className="flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] opacity-75">
                {dictionary.featured}
              </div>
              <h2 className="font-display mt-1.5 text-2xl font-semibold leading-tight sm:text-[28px]">
                {activeBanner.title}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm opacity-90 sm:text-[15px]">
                {activeBanner.message}
              </p>

              {activeBanner.ctaLabel && activeBanner.ctaLink ? (
                <div className="mt-4">
                  <Link
                    href={activeBanner.ctaLink}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-medium ring-1 ring-white/20 backdrop-blur transition hover:bg-white/25"
                  >
                    {activeBanner.ctaLabel}
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
              ) : null}
            </div>

            {hasMultipleBanners ? (
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-1.5">
                  {visibleBanners.map((banner, index) => (
                    <button
                      key={banner.id}
                      type="button"
                      aria-label={`${dictionary.goToBanner} ${index + 1}`}
                      onClick={() => setActiveIndex(index)}
                      className={
                        index === activeIndex
                          ? "h-1.5 w-6 rounded-full bg-current opacity-90 transition-all"
                          : "h-1.5 w-1.5 rounded-full bg-current opacity-40 transition-all hover:opacity-70"
                      }
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={dictionary.previous}
                    className="inline-flex size-7 items-center justify-center rounded-full bg-black/15 transition hover:bg-black/25"
                    onClick={goToPrevious}
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={dictionary.next}
                    className="inline-flex size-7 items-center justify-center rounded-full bg-black/15 transition hover:bg-black/25"
                    onClick={goToNext}
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </article>
      </div>
    </section>
  )
}
