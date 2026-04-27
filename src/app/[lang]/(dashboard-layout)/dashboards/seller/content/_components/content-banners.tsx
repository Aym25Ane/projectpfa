"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, X } from "lucide-react"

import type { SellerContentBanner } from "../_lib/types"

interface ContentBannersProps {
  banners: SellerContentBanner[]
}

const MAX_BANNERS = 3
const AUTO_SLIDE_MS = 5000
const DISMISSED_STORAGE_KEY = "seller-content-hub-dismissed-banners-v1"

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

export function ContentBanners({ banners }: ContentBannersProps) {
  const initialBanners = React.useMemo(
    () => banners.slice(0, MAX_BANNERS),
    [banners]
  )
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [isHovered, setIsHovered] = React.useState(false)
  const [dismissedBannerIds, setDismissedBannerIds] = React.useState<string[]>(
    []
  )

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DISMISSED_STORAGE_KEY)
      if (!raw) {
        return
      }

      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        setDismissedBannerIds(
          parsed.filter((value) => typeof value === "string")
        )
      }
    } catch {
      setDismissedBannerIds([])
    }
  }, [])

  const visibleBanners = React.useMemo(
    () =>
      initialBanners.filter(
        (banner) => !dismissedBannerIds.includes(banner.id)
      ),
    [dismissedBannerIds, initialBanners]
  )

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

  const dismissBanner = React.useCallback((bannerId: string) => {
    setDismissedBannerIds((current) => {
      if (current.includes(bannerId)) {
        return current
      }

      const next = [...current, bannerId]
      window.localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  if (visibleBanners.length === 0) {
    return null
  }

  return (
    <section
      aria-label="Content hub banners"
      className="animate-in fade-in-0 slide-in-from-top-1 duration-300"
    >
      <div
        className="relative h-[152px] w-full overflow-hidden rounded-2xl shadow-sm sm:h-[168px]"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {visibleBanners.map((banner, index) => {
          const isActive = index === activeIndex
          const textColor = isValidHex(banner.textColor)
            ? banner.textColor
            : banner.imageUrl
              ? "#F9FAFB"
              : getReadableTextColor(banner.backgroundColor)

          return (
            <article
              key={banner.id}
              className="absolute inset-0 transition-opacity duration-500"
              style={{
                opacity: isActive ? 1 : 0,
                pointerEvents: isActive ? "auto" : "none",
                backgroundColor: isValidHex(banner.backgroundColor)
                  ? banner.backgroundColor
                  : undefined,
              }}
            >
              {banner.imageUrl ? (
                <>
                  <img
                    src={banner.imageUrl}
                    alt=""
                    loading={isActive ? "eager" : "lazy"}
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/45" />
                </>
              ) : null}

              <div className="relative z-10 flex h-full items-center justify-between gap-4 px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <h2
                    className="line-clamp-1 text-lg font-semibold tracking-tight sm:text-xl"
                    style={textColor ? { color: textColor } : undefined}
                  >
                    {banner.title}
                  </h2>
                  <p
                    className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6"
                    style={
                      textColor
                        ? { color: textColor, opacity: 0.88 }
                        : undefined
                    }
                  >
                    {banner.message}
                  </p>

                  {banner.ctaLabel && banner.ctaLink ? (
                    <div className="mt-3">
                      <Link
                        href={banner.ctaLink}
                        className="inline-flex items-center rounded-md bg-foreground/95 px-3 py-1.5 text-xs font-medium text-background transition-colors hover:bg-foreground"
                      >
                        {banner.ctaLabel}
                      </Link>
                    </div>
                  ) : null}
                </div>

                {banner.imageUrl ? (
                  <div className="hidden h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-white/20 bg-white/10 sm:block">
                    <img
                      src={banner.imageUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                aria-label="Dismiss banner"
                className="absolute right-3 top-3 z-20 inline-flex h-7 w-7 items-center justify-center rounded-md bg-black/25 text-white/90 transition-colors hover:bg-black/40"
                onClick={() => dismissBanner(banner.id)}
              >
                <X className="h-4 w-4" />
              </button>
            </article>
          )
        })}

        {hasMultipleBanners ? (
          <>
            <button
              type="button"
              aria-label="Previous banner"
              className="absolute left-3 top-1/2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md bg-black/25 text-white transition-colors hover:bg-black/40"
              onClick={goToPrevious}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next banner"
              className="absolute right-12 top-1/2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md bg-black/25 text-white transition-colors hover:bg-black/40"
              onClick={goToNext}
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5">
              {visibleBanners.map((banner, index) => (
                <button
                  key={banner.id}
                  type="button"
                  aria-label={`Go to banner ${index + 1}`}
                  className="h-1.5 rounded-full bg-white/50 transition-all duration-200"
                  style={{ width: index === activeIndex ? 16 : 6 }}
                  onClick={() => setActiveIndex(index)}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}
