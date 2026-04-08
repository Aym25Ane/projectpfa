const YOUTUBE_PATTERNS = [
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
]

export function extractYouTubeVideoId(url: string) {
  if (!url) {
    return null
  }

  for (const pattern of YOUTUBE_PATTERNS) {
    const match = url.match(pattern)
    if (match?.[1]) {
      return match[1]
    }
  }

  return null
}

export function isYouTubeShorts(url: string): boolean {
  if (!url) return false
  return /youtube\.com\/shorts\//.test(url)
}

export function buildYouTubeEmbedUrl(
  videoId: string,
  isShorts: boolean = false
) {
  if (isShorts) {
    return `https://www.youtube.com/embed/${videoId}`
  }
  return `https://www.youtube.com/embed/${videoId}`
}

export function buildYouTubeThumbnailUrl(videoId: string) {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
}
