"use client"

import * as React from "react"

import type { MediaItem } from "@/components/ui/media-gallery"

import { useToast } from "@/hooks/use-toast"
import { MediaGallery } from "@/components/ui/media-gallery"

interface ProductImageGalleryProps {
  images: string[]
  video?: string
  productName: string
}

export function ProductImageGallery({
  images,
  video,
  productName,
}: ProductImageGalleryProps) {
  const { toast } = useToast()

  // Download functionality
  const handleDownload = React.useCallback(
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

  const handleDownloadAll = React.useCallback(async () => {
    const allMedia: MediaItem[] = images.map((src, i) => ({
      type: "image" as const,
      src,
      id: `img-${i}`,
      name: `${productName.replace(/\s+/g, "_")}_${i + 1}.jpg`,
    }))

    if (video) {
      allMedia.unshift({
        type: "video" as const,
        src: video,
        id: "video-0",
        name: `${productName.replace(/\s+/g, "_")}_video.mp4`,
      })
    }

    for (const item of allMedia) {
      await handleDownload(item)
      await new Promise((r) => setTimeout(r, 100))
    }
  }, [images, video, productName, handleDownload])

  return (
    <MediaGallery
      images={images}
      video={video}
      name={productName}
      showDownload
      onDownload={handleDownload}
      onDownloadAll={handleDownloadAll}
    />
  )
}
