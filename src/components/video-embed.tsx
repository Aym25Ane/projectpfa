"use client"

/**
 * Parse a YouTube or Vimeo URL and return the embed URL.
 * Returns null if the URL is not a valid YouTube or Vimeo URL.
 */
export function getVideoEmbedUrl(url: string): string | null {
  if (!url) return null

  // YouTube patterns
  // https://www.youtube.com/watch?v=VIDEO_ID
  // https://youtu.be/VIDEO_ID
  // https://www.youtube.com/embed/VIDEO_ID
  const youtubePatterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  ]

  for (const pattern of youtubePatterns) {
    const match = url.match(pattern)
    if (match?.[1]) {
      return `https://www.youtube.com/embed/${match[1]}`
    }
  }

  // Vimeo patterns
  // https://vimeo.com/VIDEO_ID
  // https://player.vimeo.com/video/VIDEO_ID
  const vimeoPatterns = [
    /vimeo\.com\/(\d+)/,
    /player\.vimeo\.com\/video\/(\d+)/,
  ]

  for (const pattern of vimeoPatterns) {
    const match = url.match(pattern)
    if (match?.[1]) {
      return `https://player.vimeo.com/video/${match[1]}`
    }
  }

  return null
}

interface VideoEmbedProps {
  url: string
  title?: string
  className?: string
}

export function VideoEmbed({ url, title, className }: VideoEmbedProps) {
  const embedUrl = getVideoEmbedUrl(url)

  if (!embedUrl) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
        Invalid video URL. Only YouTube and Vimeo URLs are supported.
      </div>
    )
  }

  return (
    <div className={className}>
      <div
        className="relative w-full overflow-hidden rounded-lg"
        style={{ paddingTop: "56.25%" }}
      >
        <iframe
          src={embedUrl}
          title={title ?? "Video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
    </div>
  )
}
