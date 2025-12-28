"use client"

import * as React from "react"
import Image from "next/image"

import { cn } from "@/lib/utils"

import { useToast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { DynamicIcon } from "@/components/dynamic-icon"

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
  size?: number
  format?: string
}

export function ProductImageGallery({
  images,
  video,
  productName,
}: ProductImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [isZoomed, setIsZoomed] = React.useState(false)
  const [zoomPosition, setZoomPosition] = React.useState({ x: 0, y: 0 })
  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [touchStart, setTouchStart] = React.useState<{
    x: number
    y: number
  } | null>(null)

  const { toast } = useToast()
  const imageRef = React.useRef<HTMLDivElement>(null)
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = React.useState(false)

  // Reset video state when slide changes
  React.useEffect(() => {
    setIsPlaying(false)
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
    }
  }, [selectedIndex])

  // Combine all media with metadata
  const allMedia = React.useMemo(() => {
    const mediaItems: MediaItem[] = images.map((image, index) => ({
      type: "image" as const,
      src: image,
      id: `image-${index}`,
      name: `${productName.replace(/\s+/g, "_")}_${index + 1}.jpg`,
      format: "JPEG",
    }))

    if (video) {
      mediaItems.unshift({
        type: "video" as const,
        src: video,
        id: "video-0",
        name: `${productName.replace(/\s+/g, "_")}_video.mp4`,
        format: "MP4",
      })
    }

    return mediaItems
  }, [images, video, productName])

  const currentMedia = allMedia[selectedIndex]

  // Download media functionality
  const downloadMedia = async (media: MediaItem, isAll = false) => {
    try {
      if (isAll) {
        // Download all media files
        for (const item of allMedia) {
          const response = await fetch(item.src)
          const blob = await response.blob()
          const url = window.URL.createObjectURL(blob)
          const link = document.createElement("a")
          link.href = url
          link.download = item.name
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
          window.URL.revokeObjectURL(url)
          await new Promise((resolve) => setTimeout(resolve, 100)) // Small delay between downloads
        }
        toast({
          title: "Download Complete",
          description: `Downloaded ${allMedia.length} media files`,
        })
      } else {
        const response = await fetch(media.src)
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = media.name
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)

        toast({
          title: "Download Complete",
          description: `Downloaded ${media.name}`,
        })
      }
    } catch (_error) {
      toast({
        title: "Download Failed",
        description: "Failed to download media file",
        variant: "destructive",
      })
    }
  }

  // Copy URL to clipboard
  const copyImageUrl = () => {
    navigator.clipboard.writeText(currentMedia.src)
    toast({
      title: "URL Copied",
      description: "Media URL copied to clipboard",
    })
  }

  // Mouse zoom functionality
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed || !imageRef.current) return

    const rect = imageRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100

    setZoomPosition({ x, y })
  }

  // Touch handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart({
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    })
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return

    const touchEnd = {
      x: e.changedTouches[0].clientX,
      y: e.changedTouches[0].clientY,
    }

    const diffX = touchStart.x - touchEnd.x
    const diffY = Math.abs(touchStart.y - touchEnd.y)

    // Only trigger swipe if horizontal movement is greater than vertical
    if (Math.abs(diffX) > 50 && diffY < 100) {
      if (diffX > 0) {
        // Swipe left - next image
        setSelectedIndex((prev) =>
          prev === allMedia.length - 1 ? 0 : prev + 1
        )
      } else {
        // Swipe right - previous image
        setSelectedIndex((prev) =>
          prev === 0 ? allMedia.length - 1 : prev - 1
        )
      }
    }

    setTouchStart(null)
  }

  // Navigation functions
  const goToPrevious = React.useCallback(() => {
    setSelectedIndex((prev) => (prev === 0 ? allMedia.length - 1 : prev - 1))
  }, [allMedia.length])
  const goToNext = React.useCallback(() => {
    setSelectedIndex((prev) => (prev === allMedia.length - 1 ? 0 : prev + 1))
  }, [allMedia.length])

  // Keyboard navigation
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goToPrevious()
      if (e.key === "ArrowRight") goToNext()
      if (e.key === "Escape") setIsFullscreen(false)
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [goToNext, goToPrevious])

  if (allMedia.length === 0) {
    return (
      <Card className="bg-gradient-to-br from-gray-50 to-gray-100 border-dashed">
        <CardContent className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto bg-gray-200 rounded-full flex items-center justify-center">
              <DynamicIcon name="Image" className="w-8 h-8 text-gray-400" />
            </div>
            <div>
              <h3 className="font-medium text-gray-900">No media available</h3>
              <p className="text-sm text-gray-500 mt-1">
                Product media will appear here when available
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Main Media Display */}
      <Card className="overflow-hidden bg-white shadow-sm border border-gray-200">
        <div className="relative aspect-square bg-gradient-to-br from-gray-50 to-gray-100">
          <div
            ref={imageRef}
            className="relative w-full h-full cursor-crosshair group"
            onMouseMove={handleMouseMove}
            onMouseEnter={() =>
              currentMedia.type === "image" && setIsZoomed(true)
            }
            onMouseLeave={() => setIsZoomed(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {currentMedia.type === "image" ? (
              <Image
                src={currentMedia.src}
                alt={`${productName} - Image ${selectedIndex + 1}`}
                fill
                className={cn(
                  "object-contain transition-all duration-300 ease-out",
                  isZoomed ? "scale-150" : "scale-100"
                )}
                style={
                  isZoomed
                    ? {
                        transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%`,
                      }
                    : undefined
                }
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 40vw"
                priority={selectedIndex === 0}
              />
            ) : (
              <div className="relative w-full h-full group bg-black/5">
                <video
                  ref={videoRef}
                  src={currentMedia.src}
                  className="w-full h-full object-contain"
                  controls={isPlaying}
                  playsInline
                  preload="metadata"
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                >
                  Your browser does not support the video tag.
                </video>
                {!isPlaying && (
                  <div
                    className="absolute inset-0 flex items-center justify-center cursor-pointer"
                    onClick={() => videoRef.current?.play()}
                  >
                    <div className="w-20 h-20 bg-white/90 rounded-full flex items-center justify-center shadow-xl backdrop-blur-sm transition-transform duration-200 group-hover:scale-110">
                      <DynamicIcon
                        name="Play"
                        className="h-8 w-8 text-gray-900 ml-1"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Media Actions Toolbar */}
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {/* Media Info Badge */}
              <Badge
                variant="secondary"
                className="bg-black/80 text-white text-xs font-medium px-3 py-1 backdrop-blur-sm"
              >
                {selectedIndex + 1} / {allMedia.length}
              </Badge>

              {/* Actions Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="h-9 w-9 bg-white/90 hover:bg-white text-gray-700 hover:text-gray-900 shadow-lg border border-white/50 backdrop-blur-sm"
                  >
                    <DynamicIcon name="Ellipsis" className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={() => downloadMedia(currentMedia)}>
                    <DynamicIcon name="Download" className="h-4 w-4 mr-2" />
                    Download {currentMedia.type === "image" ? "Image" : "Video"}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => downloadMedia(currentMedia, true)}
                  >
                    <DynamicIcon
                      name="CloudDownload"
                      className="h-4 w-4 mr-2"
                    />
                    Download All Media
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={copyImageUrl}>
                    <DynamicIcon name="Copy" className="h-4 w-4 mr-2" />
                    Copy URL
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsFullscreen(true)}>
                    <DynamicIcon name="Maximize" className="h-4 w-4 mr-2" />
                    View Fullscreen
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Media Type Indicator */}
            {currentMedia.type === "video" && (
              <div className="absolute top-4 left-4">
                <Badge className="bg-blue-600 text-white text-xs font-medium px-3 py-1">
                  <DynamicIcon name="Play" className="h-3 w-3 mr-1" />
                  Video
                </Badge>
              </div>
            )}

            {/* Zoom Indicator */}
            {isZoomed && currentMedia.type === "image" && (
              <div className="absolute bottom-4 left-4">
                <Badge
                  variant="outline"
                  className="bg-white/90 text-xs font-medium"
                >
                  <DynamicIcon name="ZoomIn" className="h-3 w-3 mr-1" />
                  Zoom Active
                </Badge>
              </div>
            )}

            {/* Navigation Arrows */}
            {allMedia.length > 1 && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 bg-white/90 hover:bg-white shadow-lg border-0 transition-all duration-200 opacity-0 group-hover:opacity-100"
                  onClick={goToPrevious}
                >
                  <DynamicIcon name="ChevronLeft" className="h-5 w-5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 bg-white/90 hover:bg-white shadow-lg border-0 transition-all duration-200 opacity-0 group-hover:opacity-100"
                  onClick={goToNext}
                >
                  <DynamicIcon name="ChevronRight" className="h-5 w-5" />
                </Button>
              </>
            )}

            {/* Progress Indicator */}
            {allMedia.length > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                <div className="flex gap-1.5">
                  {allMedia.map((_, index) => (
                    <button
                      aria-label={`View media ${index + 1} of ${allMedia.length}`}
                      key={index}
                      onClick={() => setSelectedIndex(index)}
                      className={cn(
                        "w-2 h-2 rounded-full transition-all duration-200",
                        index === selectedIndex
                          ? "bg-white w-6"
                          : "bg-white/50 hover:bg-white/70"
                      )}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Thumbnail Navigation */}
      {allMedia.length > 1 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-gray-900">Media Gallery</h4>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <DynamicIcon name="Image" className="h-3 w-3" />
              {allMedia.filter((m) => m.type === "image").length} images
              {allMedia.some((m) => m.type === "video") && (
                <>
                  <Separator orientation="vertical" className="h-3" />
                  <DynamicIcon name="Play" className="h-3 w-3" />
                  {allMedia.filter((m) => m.type === "video").length} video
                </>
              )}
            </div>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {allMedia.map((media, index) => (
              <button
                key={media.id}
                onClick={() => setSelectedIndex(index)}
                className={cn(
                  "relative flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden transition-all duration-200 ring-offset-2",
                  selectedIndex === index
                    ? "ring-2 ring-blue-500 shadow-lg scale-105"
                    : "ring-1 ring-gray-200 hover:ring-gray-300 hover:shadow-md"
                )}
                aria-label={`View ${media.type} ${index + 1} of ${allMedia.length}`}
              >
                <span className="sr-only">Go to media {index + 1}</span>
                {media.type === "image" ? (
                  <Image
                    src={media.src}
                    alt={`Thumbnail ${index + 1}`}
                    fill
                    className="object-cover"
                    sizes="80px"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-100 relative">
                    <video
                      src={media.src}
                      className="w-full h-full object-cover"
                      muted
                      preload="metadata"
                      playsInline
                    />
                    <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
                      <DynamicIcon
                        name="Play"
                        className="h-6 w-6 text-white drop-shadow-md"
                      />
                    </div>
                  </div>
                )}

                {/* Media Type Indicator */}
                {media.type === "video" && (
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <div className="w-6 h-6 bg-white/90 rounded-full flex items-center justify-center">
                      <DynamicIcon
                        name="Play"
                        className="h-3 w-3 text-gray-800 ml-0.5"
                      />
                    </div>
                  </div>
                )}

                {/* Selection Indicator */}
                {selectedIndex === index && (
                  <div className="absolute top-1 right-1">
                    <div className="w-4 h-4 bg-blue-600 rounded-full flex items-center justify-center">
                      <DynamicIcon
                        name="Check"
                        className="h-2.5 w-2.5 text-white"
                      />
                    </div>
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsFullscreen(false)}
        >
          <div className="relative max-w-7xl max-h-full w-full h-full flex items-center justify-center">
            {currentMedia.type === "image" ? (
              <Image
                src={currentMedia.src}
                alt={`${productName} - Fullscreen`}
                width={1920}
                height={1080}
                className="max-w-full max-h-full object-contain"
              />
            ) : (
              <video
                src={currentMedia.src}
                className="max-w-full max-h-full object-contain"
                controls
                autoPlay
              />
            )}

            <Button
              variant="ghost"
              size="icon"
              className="absolute top-4 right-4 text-white hover:bg-white/20 h-10 w-10"
              onClick={() => setIsFullscreen(false)}
            >
              <DynamicIcon name="X" className="h-5 w-5" />
            </Button>

            {allMedia.length > 1 && (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
                  onClick={(e) => {
                    e.stopPropagation()
                    goToPrevious()
                  }}
                >
                  <DynamicIcon name="ChevronLeft" className="h-6 w-6" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
                  onClick={(e) => {
                    e.stopPropagation()
                    goToNext()
                  }}
                >
                  <DynamicIcon name="ChevronRight" className="h-6 w-6" />
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
