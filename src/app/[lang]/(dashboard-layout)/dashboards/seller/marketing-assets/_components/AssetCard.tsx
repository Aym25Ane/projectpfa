"use client"

import React, { useEffect, useRef, useState } from "react"
import { Play } from "lucide-react"

import type { MarketingAsset, MarketingAssetTag } from "@prisma/client"

import { cn } from "@/lib/utils"
import { isYouTubeShorts } from "@/lib/youtube"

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

  const isYoutube =
    asset.url.includes("youtube.com") || asset.url.includes("youtu.be")
  const isVimeo = asset.url.includes("vimeo.com")
  const isExternalVideo = isYoutube || isVimeo
  const isShorts = asset.type === "VIDEO" && isYouTubeShorts(asset.url)

  useEffect(() => {
    if (asset.type !== "VIDEO" || !videoRef.current || isExternalVideo) return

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
  }, [asset.type, isExternalVideo])

  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-2xl bg-muted/20 border border-transparent transition-all duration-300",
        "hover:scale-[1.02] hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-white/5",
        "w-full"
      )}
    >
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
        <div className="relative w-full overflow-hidden">
          {asset.thumbnailUrl && (!isVisible || isExternalVideo) ? (
            <img
              src={asset.thumbnailUrl}
              alt="Video Thumbnail"
              className={cn(
                "w-full h-auto object-cover",
                isShorts && "aspect-[9/16] object-cover"
              )}
              loading="lazy"
            />
          ) : null}
          {!isExternalVideo && (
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

          <div className="absolute inset-0 flex items-center justify-center bg-black/10 transition-opacity duration-300 group-hover:bg-black/25 pointer-events-none">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
              <Play className="h-4 w-4 text-white fill-white ml-0.5" />
            </div>
          </div>

          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
            {isShorts && (
              <span className="inline-flex items-center rounded-md bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                Shorts
              </span>
            )}
          </div>

          <div className="absolute bottom-2.5 right-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm">
              <svg
                className="h-2.5 w-2.5"
                viewBox="0 0 24 24"
                fill="currentColor"
                role="img"
                aria-label="Video"
              >
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              Video
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
