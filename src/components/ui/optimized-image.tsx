"use client"

import { useState } from "react"
import Image from "next/image"

import type { ImageProps } from "next/image"

import { cn } from "@/lib/utils"

/**
 * A simple 1x1 pixel blur placeholder in base64
 * This provides a subtle gray background while images load
 */
const BLUR_PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88P/BfwYABQoBfqzKHQAAAABJRU5ErkJggg=="

/**
 * Generate a shimmer effect SVG as blur placeholder
 */
function shimmerPlaceholder(w: number, h: number): string {
  const shimmer = `
<svg width="${w}" height="${h}" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <defs>
    <linearGradient id="g">
      <stop stop-color="#f0f0f0" offset="20%" />
      <stop stop-color="#e0e0e0" offset="50%" />
      <stop stop-color="#f0f0f0" offset="70%" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#f0f0f0" />
  <rect id="r" width="${w}" height="${h}" fill="url(#g)" />
  <animate xlink:href="#r" attributeName="x" from="-${w}" to="${w}" dur="1s" repeatCount="indefinite"  />
</svg>`

  return `data:image/svg+xml;base64,${Buffer.from(shimmer).toString("base64")}`
}

export interface OptimizedImageProps
  extends Omit<ImageProps, "placeholder" | "blurDataURL"> {
  /**
   * Whether to show a blur placeholder while loading
   * @default true
   */
  showPlaceholder?: boolean
  /**
   * Type of placeholder to show
   * @default "blur"
   */
  placeholderType?: "blur" | "shimmer" | "none"
  /**
   * Custom blur data URL (optional)
   */
  customBlurDataURL?: string
  /**
   * Whether this is a priority image (above the fold)
   * If true, will not use lazy loading
   * @default false
   */
  priority?: boolean
}

/**
 * Optimized Image component with:
 * - Lazy loading by default (unless priority is set)
 * - Async decoding for better performance
 * - Blur placeholder while loading
 * - Fade-in animation on load
 */
export function OptimizedImage({
  showPlaceholder = true,
  placeholderType = "blur",
  customBlurDataURL,
  priority = false,
  className,
  onLoad,
  alt,
  width,
  height,
  fill,
  ...props
}: OptimizedImageProps) {
  const [isLoaded, setIsLoaded] = useState(false)

  // Determine placeholder
  let placeholder: "blur" | "empty" = "empty"
  let blurDataURL: string | undefined

  if (showPlaceholder && placeholderType !== "none") {
    placeholder = "blur"
    if (customBlurDataURL) {
      blurDataURL = customBlurDataURL
    } else if (placeholderType === "shimmer" && width && height) {
      blurDataURL = shimmerPlaceholder(Number(width), Number(height))
    } else {
      blurDataURL = BLUR_PLACEHOLDER
    }
  }

  return (
    <Image
      {...props}
      alt={alt}
      width={width}
      height={height}
      fill={fill}
      priority={priority}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      placeholder={placeholder}
      blurDataURL={blurDataURL}
      className={cn(
        // Fade-in animation
        "transition-opacity duration-300",
        isLoaded ? "opacity-100" : "opacity-0",
        className
      )}
      onLoad={(e) => {
        setIsLoaded(true)
        onLoad?.(e)
      }}
    />
  )
}

/**
 * Simple wrapper for product images with optimized defaults
 */
export function ProductImage({
  src,
  alt,
  className,
  ...props
}: Omit<OptimizedImageProps, "placeholderType">) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      placeholderType="blur"
      className={cn("object-cover", className)}
      {...props}
    />
  )
}

/**
 * Avatar/profile image with optimized defaults
 */
export function ProfileImage({
  src,
  alt,
  className,
  ...props
}: Omit<OptimizedImageProps, "placeholderType">) {
  return (
    <OptimizedImage
      src={src}
      alt={alt}
      placeholderType="blur"
      className={cn("object-cover rounded-full", className)}
      {...props}
    />
  )
}
