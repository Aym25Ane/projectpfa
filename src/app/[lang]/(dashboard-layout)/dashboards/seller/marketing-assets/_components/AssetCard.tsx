"use client"

import React, { useEffect, useRef, useState } from "react"
import { Play } from "lucide-react"

import type { MarketingAsset, MarketingAssetTag } from "@prisma/client"

import { cn } from "@/lib/utils"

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

  const isYoutubeOrVimeo =
    asset.url.includes("youtube.com") ||
    asset.url.includes("youtu.be") ||
    asset.url.includes("vimeo.com")

  useEffect(() => {
    if (asset.type !== "VIDEO" || !videoRef.current || isYoutubeOrVimeo) return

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
  }, [asset.type, isYoutubeOrVimeo])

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
          {/* We use a standard img tag here because aspect ratio varies, but Next/Image is preferred.
              Since we don't know the aspect ratio, Next Image requires width/height or layout fill. 
              Using object-cover with a generic min-height is decent. */}
          <img
            src={asset.url || asset.thumbnailUrl || ""}
            alt={asset.title || "Marketing Asset"}
            className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="relative w-full">
          {asset.thumbnailUrl && (!isVisible || isYoutubeOrVimeo) ? (
            <img
              src={asset.thumbnailUrl}
              alt="Video Thumbnail"
              className="w-full h-auto object-cover"
              loading="lazy"
            />
          ) : null}
          {!isYoutubeOrVimeo && (
            <video
              ref={videoRef}
              src={asset.url}
              muted
              loop
              playsInline
              poster={asset.thumbnailUrl || undefined}
              className={cn(
                "w-full h-auto object-cover transition-opacity duration-300",
                !isVisible && asset.thumbnailUrl
                  ? "opacity-0 absolute inset-0"
                  : "opacity-100 relative"
              )}
            />
          )}
          {/* Play Icon Overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100 pointer-events-none">
            <div className="rounded-full bg-white/20 p-4 backdrop-blur-md">
              <Play className="h-6 w-6 text-white fill-white" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
