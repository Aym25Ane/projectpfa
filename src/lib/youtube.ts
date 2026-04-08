const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/

function parseUrl(url: string) {
  try {
    return new URL(url)
  } catch {
    return null
  }
}

function normalizeHostname(hostname: string) {
  return hostname.toLowerCase().replace(/^www\./, "")
}

function isValidYoutubeVideoId(videoId: string) {
  return YOUTUBE_VIDEO_ID_REGEX.test(videoId)
}

function getYouTubePathPrefix(url: string) {
  const parsed = parseUrl(url)
  if (!parsed) {
    return null
  }

  const pathSegments = parsed.pathname.split("/").filter(Boolean)
  return pathSegments[0] ?? null
}

export function extractYouTubeVideoId(url: string) {
  if (!url) {
    return null
  }

  const parsed = parseUrl(url)
  if (!parsed) {
    return null
  }

  const hostname = normalizeHostname(parsed.hostname)
  const pathSegments = parsed.pathname.split("/").filter(Boolean)

  if (hostname === "youtu.be") {
    const id = pathSegments[0]
    if (id && isValidYoutubeVideoId(id)) {
      return id
    }
    return null
  }

  if (
    !["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(hostname)
  ) {
    return null
  }

  if (parsed.pathname === "/watch") {
    const id = parsed.searchParams.get("v")
    if (id && isValidYoutubeVideoId(id)) {
      return id
    }
    return null
  }

  const [prefix, id] = pathSegments
  if (
    ["embed", "shorts", "live", "v"].includes(prefix) &&
    id &&
    isValidYoutubeVideoId(id)
  ) {
    return id
  }

  return null
}

export function isYouTubeShorts(url: string): boolean {
  return getYouTubePathPrefix(url) === "shorts"
}

export function buildYouTubeEmbedUrl(videoId: string) {
  return `https://www.youtube.com/embed/${videoId}`
}

export function buildYouTubeThumbnailUrl(videoId: string) {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
}

export function getMarketingVideoMetadata(url: string): {
  platform: "youtube"
  videoEmbedUrl: string
  videoThumbnail: string | null
  isShort: boolean
} | null {
  const youtubeVideoId = extractYouTubeVideoId(url)
  if (youtubeVideoId) {
    return {
      platform: "youtube",
      videoEmbedUrl: buildYouTubeEmbedUrl(youtubeVideoId),
      videoThumbnail: buildYouTubeThumbnailUrl(youtubeVideoId),
      isShort: isYouTubeShorts(url),
    }
  }

  return null
}
