"use client"

import * as React from "react"
import Image from "next/image"
import { useDirection } from "@radix-ui/react-direction"

import { cn } from "@/lib/utils"
import { useToast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DynamicIcon } from "@/components/dynamic-icon"

// =============================================================================
// Types
// =============================================================================

interface ProductImageGalleryProps {
  images: string[]
  video?: string
  productName: string
}

interface MediaItem {
  type: "image" | "video"
  src: string
  id: string
  name: string
}

// =============================================================================
// Constants
// =============================================================================

const SWIPE_THRESHOLD = 50
const SWIPE_VELOCITY_THRESHOLD = 0.3

// =============================================================================
// Custom Hooks
// =============================================================================

function useSwipeNavigation(
  onNext: () => void,
  onPrevious: () => void,
  isRTL: boolean,
  enabled: boolean = true
) {
  const touchRef = React.useRef<{
    startX: number
    startY: number
    startTime: number
  } | null>(null)

  const handleTouchStart = React.useCallback(
    (e: React.TouchEvent) => {
      if (!enabled) return
      touchRef.current = {
        startX: e.touches[0].clientX,
        startY: e.touches[0].clientY,
        startTime: Date.now(),
      }
    },
    [enabled]
  )

  const handleTouchEnd = React.useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || !touchRef.current) return

      const { startX, startY, startTime } = touchRef.current
      const endX = e.changedTouches[0].clientX
      const endY = e.changedTouches[0].clientY
      const deltaTime = Date.now() - startTime

      const diffX = startX - endX
      const diffY = Math.abs(startY - endY)
      const velocity = Math.abs(diffX) / deltaTime

      // Only trigger swipe if horizontal movement is significant
      // and greater than vertical movement
      const isValidSwipe =
        (Math.abs(diffX) > SWIPE_THRESHOLD ||
          velocity > SWIPE_VELOCITY_THRESHOLD) &&
        diffY < 100

      if (isValidSwipe) {
        // In RTL mode, swipe directions are reversed
        const swipedLeft = diffX > 0
        if (isRTL) {
          swipedLeft ? onPrevious() : onNext()
        } else {
          swipedLeft ? onNext() : onPrevious()
        }
      }

      touchRef.current = null
    },
    [enabled, isRTL, onNext, onPrevious]
  )

  return { handleTouchStart, handleTouchEnd }
}

// =============================================================================
// Sub-Components
// =============================================================================

interface VideoPlayerProps {
  src: string
  productName: string
  onSwipeStart: (e: React.TouchEvent) => void
  onSwipeEnd: (e: React.TouchEvent) => void
}

function VideoPlayer({
  src,
  productName,
  onSwipeStart,
  onSwipeEnd,
}: VideoPlayerProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [duration, setDuration] = React.useState(0)

  const togglePlay = React.useCallback(() => {
    if (!videoRef.current) return
    if (isPlaying) {
      videoRef.current.pause()
    } else {
      videoRef.current.play()
    }
  }, [isPlaying])

  const handleTimeUpdate = React.useCallback(() => {
    if (!videoRef.current) return
    const current = videoRef.current.currentTime
    const total = videoRef.current.duration
    setProgress((current / total) * 100)
  }, [])

  const handleLoadedMetadata = React.useCallback(() => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration)
    }
  }, [])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  return (
    <div
      className="relative w-full h-full bg-black flex items-center justify-center"
      onTouchStart={!isPlaying ? onSwipeStart : undefined}
      onTouchEnd={!isPlaying ? onSwipeEnd : undefined}
    >
      <video
        ref={videoRef}
        src={src}
        className="w-full h-full object-contain"
        playsInline
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        aria-label={`${productName} video`}
      />

      {/* Custom Play Button Overlay */}
      {!isPlaying && (
        <button
          onClick={togglePlay}
          className="absolute inset-0 flex items-center justify-center bg-black/20 active:bg-black/30 transition-colors"
          aria-label="Play video"
        >
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/95 rounded-full flex items-center justify-center shadow-2xl backdrop-blur-sm transform active:scale-95 transition-transform">
            <DynamicIcon
              name="Play"
              className="w-7 h-7 sm:w-8 sm:h-8 text-gray-900 ms-1"
            />
          </div>
        </button>
      )}

      {/* Video Controls - Minimalist Design */}
      {isPlaying && (
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/60 to-transparent p-4 pt-12">
          {/* Progress Bar */}
          <div className="mb-3">
            <div className="h-1 bg-white/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Controls Row */}
          <div className="flex items-center justify-between">
            <button
              onClick={togglePlay}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-white/20 active:bg-white/30 transition-colors"
              aria-label="Pause video"
            >
              <DynamicIcon name="Pause" className="w-5 h-5 text-white" />
            </button>

            <span className="text-xs text-white/80 font-medium tabular-nums">
              {formatTime((progress / 100) * duration)} / {formatTime(duration)}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

interface MediaIndicatorProps {
  total: number
  current: number
  onSelect: (index: number) => void
}

function MediaIndicator({ total, current, onSelect }: MediaIndicatorProps) {
  if (total <= 1) return null

  return (
    <div className="absolute bottom-4 inset-x-0 flex justify-center pointer-events-none">
      <div className="flex items-center gap-1.5 px-3 py-2 bg-black/40 backdrop-blur-sm rounded-full pointer-events-auto">
        {Array.from({ length: total }).map((_, index) => (
          <button
            key={index}
            onClick={() => onSelect(index)}
            aria-label={`Go to media ${index + 1}`}
            className={cn(
              "rounded-full transition-all duration-300 ease-out",
              index === current
                ? "w-6 h-2 bg-white"
                : "w-2 h-2 bg-white/50 hover:bg-white/70"
            )}
          />
        ))}
      </div>
    </div>
  )
}

interface ThumbnailStripProps {
  media: MediaItem[]
  selectedIndex: number
  onSelect: (index: number) => void
}

function ThumbnailStrip({ media, selectedIndex, onSelect }: ThumbnailStripProps) {
  const scrollRef = React.useRef<HTMLDivElement>(null)

  // Auto-scroll to selected thumbnail
  React.useEffect(() => {
    const container = scrollRef.current
    if (!container) return

    const selectedThumb = container.children[selectedIndex] as HTMLElement
    if (!selectedThumb) return

    const containerRect = container.getBoundingClientRect()
    const thumbRect = selectedThumb.getBoundingClientRect()

    const isOutOfView =
      thumbRect.left < containerRect.left ||
      thumbRect.right > containerRect.right

    if (isOutOfView) {
      selectedThumb.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      })
    }
  }, [selectedIndex])

  if (media.length <= 1) return null

  return (
    <div className="px-4 pb-4">
      <div
        ref={scrollRef}
        className="flex gap-2 overflow-x-auto scrollbar-hide snap-x snap-mandatory -mx-4 px-4"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {media.map((item, index) => (
          <button
            key={item.id}
            onClick={() => onSelect(index)}
            aria-label={`View ${item.type} ${index + 1}`}
            className={cn(
              "relative flex-shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden snap-start transition-all duration-200",
              selectedIndex === index
                ? "ring-2 ring-offset-2 ring-gray-900 dark:ring-white"
                : "ring-1 ring-gray-200 dark:ring-gray-700 opacity-60 hover:opacity-100"
            )}
          >
            {item.type === "image" ? (
              <Image
                src={item.src}
                alt={`Thumbnail ${index + 1}`}
                fill
                className="object-cover"
                sizes="64px"
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full bg-gray-900 flex items-center justify-center">
                <div className="w-8 h-8 bg-white/90 rounded-full flex items-center justify-center">
                  <DynamicIcon
                    name="Play"
                    className="w-4 h-4 text-gray-900 ms-0.5"
                  />
                </div>
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export function ProductImageGallery({
  images,
  video,
  productName,
}: ProductImageGalleryProps) {
  const direction = useDirection()
  const isRTL = direction === "rtl"
  const { toast } = useToast()

  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [isFullscreen, setIsFullscreen] = React.useState(false)

  // Build media array - video first if present
  const allMedia = React.useMemo<MediaItem[]>(() => {
    const items: MediaItem[] = images.map((src, i) => ({
      type: "image",
      src,
      id: `img-${i}`,
      name: `${productName.replace(/\s+/g, "_")}_${i + 1}.jpg`,
    }))

    if (video) {
      items.unshift({
        type: "video",
        src: video,
        id: "video-0",
        name: `${productName.replace(/\s+/g, "_")}_video.mp4`,
      })
    }

    return items
  }, [images, video, productName])

  const currentMedia = allMedia[selectedIndex]
  const isVideo = currentMedia?.type === "video"

  // Navigation handlers
  const goToNext = React.useCallback(() => {
    setSelectedIndex((prev) => (prev + 1) % allMedia.length)
  }, [allMedia.length])

  const goToPrevious = React.useCallback(() => {
    setSelectedIndex((prev) => (prev - 1 + allMedia.length) % allMedia.length)
  }, [allMedia.length])

  // Swipe navigation (direction-aware)
  const { handleTouchStart, handleTouchEnd } = useSwipeNavigation(
    goToNext,
    goToPrevious,
    isRTL,
    !isVideo
  )

  // Keyboard navigation (direction-aware)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false)
        return
      }

      // Respect RTL for keyboard navigation
      if (e.key === "ArrowLeft") {
        isRTL ? goToNext() : goToPrevious()
      } else if (e.key === "ArrowRight") {
        isRTL ? goToPrevious() : goToNext()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [goToNext, goToPrevious, isRTL])

  // Download functionality
  const downloadMedia = React.useCallback(
    async (item: MediaItem) => {
      try {
        const response = await fetch(item.src)
        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = item.name
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)

        toast({
          title: "Download Complete",
          description: item.name,
        })
      } catch {
        toast({
          title: "Download Failed",
          description: "Could not download the file",
          variant: "destructive",
        })
      }
    },
    [toast]
  )

  const downloadAll = React.useCallback(async () => {
    for (const item of allMedia) {
      await downloadMedia(item)
      await new Promise((r) => setTimeout(r, 100))
    }
  }, [allMedia, downloadMedia])

  // Empty state
  if (allMedia.length === 0) {
    return (
      <div className="aspect-square bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center">
        <div className="text-center p-6">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center">
            <DynamicIcon name="Image" className="w-8 h-8 text-gray-400" />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No media available
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Main Gallery */}
      <div className="relative bg-gray-100 dark:bg-gray-900 rounded-2xl overflow-hidden">
        {/* Media Container */}
        <div
          className="relative aspect-square"
          onTouchStart={!isVideo ? handleTouchStart : undefined}
          onTouchEnd={!isVideo ? handleTouchEnd : undefined}
        >
          {isVideo ? (
            <VideoPlayer
              src={currentMedia.src}
              productName={productName}
              onSwipeStart={handleTouchStart}
              onSwipeEnd={handleTouchEnd}
            />
          ) : (
            <Image
              src={currentMedia.src}
              alt={`${productName} - ${selectedIndex + 1}`}
              fill
              className="object-contain"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 40vw"
              priority={selectedIndex === 0}
              draggable={false}
            />
          )}

          {/* Top Actions Bar */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none">
            {/* Media Type Badge */}
            {isVideo && (
              <Badge className="bg-gray-900/80 text-white text-xs font-medium px-2.5 py-1 backdrop-blur-sm pointer-events-auto">
                <DynamicIcon name="Play" className="w-3 h-3 me-1" />
                Video
              </Badge>
            )}
            {!isVideo && <div />}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pointer-events-auto">
              {/* Counter Badge */}
              {allMedia.length > 1 && (
                <Badge
                  variant="secondary"
                  className="bg-black/60 text-white text-xs font-medium px-2.5 py-1 backdrop-blur-sm tabular-nums"
                >
                  {selectedIndex + 1} / {allMedia.length}
                </Badge>
              )}

              {/* Download Button */}
              <Button
                variant="secondary"
                size="icon"
                className="w-8 h-8 bg-black/60 hover:bg-black/80 text-white border-0 backdrop-blur-sm"
                onClick={() => downloadMedia(currentMedia)}
                aria-label="Download media"
              >
                <DynamicIcon name="Download" className="w-4 h-4" />
              </Button>

              {/* Fullscreen Button */}
              <Button
                variant="secondary"
                size="icon"
                className="w-8 h-8 bg-black/60 hover:bg-black/80 text-white border-0 backdrop-blur-sm"
                onClick={() => setIsFullscreen(true)}
                aria-label="View fullscreen"
              >
                <DynamicIcon name="Maximize2" className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Navigation Arrows - Hidden on mobile, visible on hover for desktop */}
          {allMedia.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="absolute start-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 hover:bg-white shadow-lg hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={goToPrevious}
                aria-label="Previous media"
              >
                <DynamicIcon
                  name={isRTL ? "ChevronRight" : "ChevronLeft"}
                  className="w-5 h-5"
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="absolute end-2 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 hover:bg-white shadow-lg hidden sm:flex opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={goToNext}
                aria-label="Next media"
              >
                <DynamicIcon
                  name={isRTL ? "ChevronLeft" : "ChevronRight"}
                  className="w-6 h-6"
                />
              </Button>
            </>
          )}

          {/* Progress Indicator */}
          <MediaIndicator
            total={allMedia.length}
            current={selectedIndex}
            onSelect={setSelectedIndex}
          />
        </div>
      </div>

      {/* Thumbnail Strip */}
      <ThumbnailStrip
        media={allMedia}
        selectedIndex={selectedIndex}
        onSelect={setSelectedIndex}
      />

      {/* Download All Button */}
      {allMedia.length > 1 && (
        <div className="px-4">
          <Button
            variant="outline"
            className="w-full h-11 text-sm font-medium"
            onClick={downloadAll}
          >
            <DynamicIcon name="Download" className="w-4 h-4 me-2" />
            Download All ({allMedia.length})
          </Button>
        </div>
      )}

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 bg-black flex items-center justify-center"
          onClick={() => setIsFullscreen(false)}
        >
          {/* Close Button */}
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 end-4 z-10 w-10 h-10 text-white hover:bg-white/20"
            onClick={() => setIsFullscreen(false)}
            aria-label="Close fullscreen"
          >
            <DynamicIcon name="X" className="w-6 h-6" />
          </Button>

          {/* Media */}
          <div
            className="relative w-full h-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={!isVideo ? handleTouchStart : undefined}
            onTouchEnd={!isVideo ? handleTouchEnd : undefined}
          >
            {isVideo ? (
              <video
                src={currentMedia.src}
                className="max-w-full max-h-full"
                controls
                autoPlay
                playsInline
              />
            ) : (
              <Image
                src={currentMedia.src}
                alt={`${productName} - Fullscreen`}
                fill
                className="object-contain"
                sizes="100vw"
                priority
              />
            )}
          </div>

          {/* Fullscreen Navigation */}
          {allMedia.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="absolute start-4 top-1/2 -translate-y-1/2 w-12 h-12 text-white hover:bg-white/20"
                onClick={(e) => {
                  e.stopPropagation()
                  goToPrevious()
                }}
                aria-label="Previous media"
              >
                <DynamicIcon
                  name={isRTL ? "ChevronRight" : "ChevronLeft"}
                  className="w-6 h-6"
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="absolute end-4 top-1/2 -translate-y-1/2 w-12 h-12 text-white hover:bg-white/20"
                onClick={(e) => {
                  e.stopPropagation()
                  goToNext()
                }}
                aria-label="Next media"
              >
                <DynamicIcon
                  name={isRTL ? "ChevronLeft" : "ChevronRight"}
                  className="w-6 h-6"
                />
              </Button>

              {/* Fullscreen Indicator */}
              <div className="absolute bottom-6 inset-x-0 flex justify-center">
                <div className="flex items-center gap-1.5 px-4 py-2 bg-white/10 backdrop-blur-sm rounded-full">
                  {allMedia.map((_, index) => (
                    <button
                      key={index}
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedIndex(index)
                      }}
                      aria-label={`Go to media ${index + 1}`}
                      className={cn(
                        "rounded-full transition-all duration-300",
                        index === selectedIndex
                          ? "w-6 h-2 bg-white"
                          : "w-2 h-2 bg-white/50 hover:bg-white/70"
                      )}
                    />
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
