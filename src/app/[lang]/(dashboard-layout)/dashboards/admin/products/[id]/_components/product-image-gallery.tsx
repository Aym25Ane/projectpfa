"use client"

import { MediaGallery } from "@/components/ui/media-gallery"

interface ProductImageGalleryProps {
  images: string[]
  video?: string | null
  productName: string
  className?: string
}

export function ProductImageGallery({
  images,
  video,
  productName,
  className,
}: ProductImageGalleryProps) {
  return (
    <MediaGallery
      images={images}
      video={video}
      name={productName}
      className={className}
    />
  )
}
