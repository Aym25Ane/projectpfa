"use client"

import * as React from "react"
import Image from "next/image"
import type { CarouselApi } from "@/components/ui/carousel"
import { Card, CardContent } from "@/components/ui/card"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Play, Pause, Maximize2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"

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
  className 
}: ProductImageGalleryProps) {
  const [api, setApi] = React.useState<CarouselApi>()
  const [current, setCurrent] = React.useState(0)
  const [count, setCount] = React.useState(0)
  const [isVideoPlaying, setIsVideoPlaying] = React.useState(false)
  const videoRef = React.useRef<HTMLVideoElement>(null)

  // Combine images and video into a single media array
  const mediaItems = React.useMemo(() => {
    const items: Array<{ type: 'image' | 'video'; src: string; index: number }> = []
    
    // Add images
    images.forEach((image, index) => {
      items.push({ type: 'image', src: image, index })
    })
    
    // Add video if exists
    if (video) {
      items.push({ type: 'video', src: video, index: images.length })
    }
    
    return items
  }, [images, video])

  React.useEffect(() => {
    if (!api) {
      return
    }

    setCount(api.scrollSnapList().length)
    setCurrent(api.selectedScrollSnap() + 1)

    api.on("select", () => {
      setCurrent(api.selectedScrollSnap() + 1)
    })
  }, [api])

  const toggleVideo = () => {
    if (videoRef.current) {
      if (isVideoPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
      setIsVideoPlaying(!isVideoPlaying)
    }
  }

  const currentMediaItem = mediaItems[current - 1]

  if (mediaItems.length === 0) {
    return (
      <Card className={cn("overflow-hidden", className)}>
        <CardContent className="p-0">
          <AspectRatio ratio={1}>
            <div className="flex h-full w-full items-center justify-center bg-muted">
              <div className="text-center">
                <div className="text-muted-foreground">No images available</div>
              </div>
            </div>
          </AspectRatio>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Main Carousel */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <Carousel setApi={setApi} className="w-full">
            <CarouselContent>
              {mediaItems.map((item) => (
                <CarouselItem key={item.index}>
                  <AspectRatio ratio={1}>
                    <div className="relative h-full w-full">
                      {item.type === 'image' ? (
                        <Dialog>
                          <DialogTrigger asChild>
                            <div className="group relative h-full w-full cursor-pointer">
                              <Image
                                src={item.src}
                                alt={`${productName} - Image ${item.index + 1}`}
                                fill
                                className="object-cover transition-transform group-hover:scale-105"
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                              />
                              <div className="absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
                              <div className="absolute bottom-2 right-2 opacity-0 transition-opacity group-hover:opacity-100">
                                <Button size="sm" variant="secondary">
                                  <Maximize2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl">
                            <VisuallyHidden>
                              <DialogTitle>{productName} - Image {item.index + 1}</DialogTitle>
                            </VisuallyHidden>
                            <AspectRatio ratio={16/9}>
                              <Image
                                src={item.src}
                                alt={`${productName} - Image ${item.index + 1}`}
                                fill
                                className="object-contain"
                                sizes="100vw"
                              />
                            </AspectRatio>
                          </DialogContent>
                        </Dialog>
                      ) : (
                        <div className="relative h-full w-full">
                          <video
                            ref={videoRef}
                            src={item.src}
                            className="h-full w-full object-cover"
                            onPlay={() => setIsVideoPlaying(true)}
                            onPause={() => setIsVideoPlaying(false)}
                            onEnded={() => setIsVideoPlaying(false)}
                            poster={images[0]} // Use first image as poster
                          />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <Button
                              size="lg"
                              variant="secondary"
                              className="h-16 w-16 rounded-full"
                              onClick={toggleVideo}
                            >
                              {isVideoPlaying ? (
                                <Pause className="h-8 w-8" />
                              ) : (
                                <Play className="h-8 w-8" />
                              )}
                            </Button>
                          </div>
                          <Badge 
                            variant="secondary" 
                            className="absolute top-2 left-2"
                          >
                            Video
                          </Badge>
                        </div>
                      )}
                    </div>
                  </AspectRatio>
                </CarouselItem>
              ))}
            </CarouselContent>
            {mediaItems.length > 1 && (
              <>
                <CarouselPrevious className="left-2" />
                <CarouselNext className="right-2" />
              </>
            )}
          </Carousel>
        </CardContent>
      </Card>

      {/* Thumbnail Navigation */}
      {mediaItems.length > 1 && (
        <div className="grid grid-cols-4 gap-2">
          {mediaItems.map((item, index) => (
            <Card
              key={item.index}
              className={cn(
                "cursor-pointer overflow-hidden transition-all hover:ring-2 hover:ring-primary",
                current - 1 === index && "ring-2 ring-primary"
              )}
              onClick={() => api?.scrollTo(index)}
            >
              <CardContent className="p-0">
                <AspectRatio ratio={1}>
                  {item.type === 'image' ? (
                    <Image
                      src={item.src}
                      alt={`${productName} - Thumbnail ${item.index + 1}`}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 25vw, 10vw"
                    />
                  ) : (
                    <div className="relative h-full w-full">
                      <Image
                        src={images[0] || '/placeholder-image.jpg'}
                        alt={`${productName} - Video thumbnail`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 25vw, 10vw"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <Play className="h-6 w-6 text-white" />
                      </div>
                      <Badge 
                        variant="secondary" 
                        className="absolute bottom-1 right-1 text-xs"
                      >
                        Video
                      </Badge>
                    </div>
                  )}
                </AspectRatio>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Media Counter */}
      {mediaItems.length > 1 && (
        <div className="flex items-center justify-center">
          <Badge variant="outline" className="text-xs">
            {current} of {count} {currentMediaItem?.type === 'video' ? '(Video)' : '(Image)'}
          </Badge>
        </div>
      )}
    </div>
  )
}
