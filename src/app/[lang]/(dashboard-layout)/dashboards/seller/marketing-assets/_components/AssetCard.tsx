"use client"

import React, { useEffect, useRef, useState } from "react"
import { Play } from "lucide-react"

import type { MarketingAsset, MarketingAssetTag } from "@prisma/client"

import { cn } from "@/lib/utils"
import { getMarketingVideoMetadata } from "@/lib/youtube"

type AssetWithRelations = MarketingAsset & {
  tags: { tag: MarketingAssetTag }[]
}

export default function AssetCard({
  asset,
  onClick,
}: {
  asset: AssetWithRelations
  onClick: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  const videoMetadata =
    asset.type === "VIDEO" ? getMarketingVideoMetadata(asset.url) : null
  const videoPoster =
    asset.thumbnailUrl || videoMetadata?.videoThumbnail || null
  const isYouTubeShort = Boolean(videoMetadata?.isShort)

  const hasExternalEmbed =
    asset.type === "VIDEO" ? Boolean(videoMetadata) : false

  useEffect(() => {
    if (asset.type !== "VIDEO" || !videoRef.current || hasExternalEmbed) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            videoRef.current?.play().catch(() => {})
          } else {
            setIsVisible(false)
            videoRef.current?.pause()
          }
        })
      },
      { threshold: 0.5 }
    )

    observer.observe(videoRef.current)
    return () => observer.disconnect()
  }, [asset.type, hasExternalEmbed])

  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-2xl bg-muted/20 border border-transparent transition-all duration-300",
        "hover:scale-[1.02] hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-white/5",
        "aspect-auto w-full"
      )}
    >
      {/* Media Layer */}
      {asset.type === "IMAGE" ? (
        <div className="relative w-full overflow-hidden">
          <img
            src={asset.url || asset.thumbnailUrl || ""}
            alt={asset.title || "Marketing Asset"}
            className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        </div>
      ) : (
        <div
          className={cn(
            "relative w-full overflow-hidden",
            isYouTubeShort ? "aspect-[9/16]" : "aspect-video"
          )}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-muted/55 via-muted/15 to-muted/60" />
          {videoPoster ? (
            <img
              src={videoPoster}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
              loading="lazy"
            />
          ) : null}
          <div className="absolute inset-2 overflow-hidden rounded-[18px] border border-white/45 bg-black/75 shadow-[0_18px_46px_rgba(15,23,42,0.28)]">
            {videoPoster && (!isVisible || hasExternalEmbed) ? (
              <img
                src={videoPoster}
                alt="Video Thumbnail"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                loading="lazy"
              />
            ) : null}
            {!hasExternalEmbed && (
              <video
                ref={videoRef}
                src={asset.url}
                muted
                loop
                playsInline
                poster={videoPoster || undefined}
                className={cn(
                  "h-full w-full transition-opacity duration-300",
                  isYouTubeShort ? "object-cover" : "object-contain",
                  !isVisible && videoPoster
                    ? "opacity-0 absolute inset-0"
                    : "opacity-100 relative"
                )}
              />
            )}
            {hasExternalEmbed && !videoPoster ? (
              <div className="flex h-full w-full items-center justify-center bg-muted/25 text-muted-foreground">
                <Play className="h-7 w-7 fill-current" />
              </div>
            ) : null}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-black/10" />
            <div className="pointer-events-none absolute left-3 top-3 rounded-full border border-white/35 bg-black/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/90 backdrop-blur-md">
              {isYouTubeShort ? "Short" : "Video"}
            </div>
            <div className="pointer-events-none absolute bottom-3 right-3 rounded-full border border-white/40 bg-white/20 p-2.5 text-white shadow-lg backdrop-blur-lg">
              <Play className="h-4 w-4 fill-current" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
