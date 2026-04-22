"use client"

import * as React from "react"
import { toast } from "sonner"
import { Check, Copy, Download, ExternalLink, X } from "lucide-react"

import type { MarketingAssetRow } from "../types"

import { cn } from "@/lib/utils"
import { getMarketingVideoMetadata } from "@/lib/youtube"

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

interface AssetPreviewModalProps {
  asset: MarketingAssetRow | null
  onClose: () => void
  dictionary?: any
}

export function AssetPreviewModal({
  asset,
  onClose,
  dictionary,
}: AssetPreviewModalProps) {
  const [copied, setCopied] = React.useState(false)

  if (!asset) return null

  const videoMetadata =
    asset.type === "VIDEO" ? getMarketingVideoMetadata(asset.url) : null
  const embedUrl = videoMetadata?.videoEmbedUrl
  const isYouTubeShort = Boolean(videoMetadata?.isShort)
  const mediaPoster =
    asset.thumbnailUrl || videoMetadata?.videoThumbnail || null

  const handleDownloadImage = async () => {
    if (asset.type !== "IMAGE") return

    try {
      const response = await fetch(asset.url)
      const blob = await response.blob()
      const downloadUrl = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.style.display = "none"
      a.href = downloadUrl
      a.download = asset.title || "marketing-asset"
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(downloadUrl)
      a.remove()
      toast.success(dictionary?.preview?.downloadStarted || "Download started")
    } catch (_error) {
      window.open(asset.url, "_blank")
      toast.success(dictionary?.preview?.openedNewTab || "Opened in new tab")
    }
  }

  const handleOpenVideo = () => {
    window.open(asset.url, "_blank")
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(asset.url)
      setCopied(true)
      toast.success(dictionary?.preview?.copied || "Link copied to clipboard")
      setTimeout(() => setCopied(false), 2000)
    } catch (_error) {
      toast.error(dictionary?.preview?.copyFailed || "Failed to copy link")
    }
  }

  return (
    <Dialog open={!!asset} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "p-0 overflow-hidden bg-background rounded-2xl md:rounded-3xl border border-border/50 shadow-2xl focus:outline-none flex flex-col max-h-[95dvh] md:max-h-[90dvh] [&>button:last-child]:hidden",
          isYouTubeShort
            ? "max-w-md lg:max-w-md w-[95vw] sm:w-[90vw]"
            : "max-w-3xl lg:max-w-5xl w-[95vw] sm:w-[90vw]"
        )}
      >
        <div className="flex items-center justify-between px-4 md:px-6 pt-4 md:pt-5 pb-3 shrink-0 bg-background z-10 border-b border-border/30">
          <DialogTitle className="min-w-0 pr-3 truncate text-lg md:text-xl font-semibold tracking-tight text-foreground leading-tight">
            {asset.title || dictionary?.preview?.untitled || "Untitled Asset"}
          </DialogTitle>

          <div className="flex items-center gap-1 shrink-0">
            {asset.type === "IMAGE" ? (
              <button
                type="button"
                onClick={handleDownloadImage}
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
              >
                <Download className="h-[18px] w-[18px]" />
                <span className="sr-only">
                  {dictionary?.preview?.download || "Download"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenVideo}
                className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
              >
                <ExternalLink className="h-[18px] w-[18px]" />
                <span className="sr-only">
                  {dictionary?.preview?.openVideo || "Open video"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
            >
              {copied ? (
                <Check className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-500" />
              ) : (
                <Copy className="h-[18px] w-[18px]" />
              )}
              <span className="sr-only">
                {copied
                  ? dictionary?.preview?.copiedLabel || "Copied"
                  : dictionary?.preview?.copyLink || "Copy link"}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors"
            >
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="relative w-full flex-1 min-h-0 overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-muted/45 via-muted/10 to-muted/45" />
            {mediaPoster ? (
              <img
                src={mediaPoster}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-3xl"
              />
            ) : null}

            <div className="relative flex h-full items-center justify-center px-3 py-3 sm:px-4 md:px-6 md:py-4">
              {asset.type === "IMAGE" ? (
                <div className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-[22px] border border-border/45 bg-background/85 shadow-[0_24px_64px_rgba(15,23,42,0.12)] backdrop-blur-sm">
                  <img
                    src={asset.url}
                    alt={asset.title || "Asset Preview"}
                    className="w-full h-auto max-h-[calc(100dvh-15rem)] object-contain transition-opacity duration-300"
                  />
                </div>
              ) : embedUrl ? (
                <div
                  className={cn(
                    "relative mx-auto w-full overflow-hidden rounded-[22px] border border-border/45 bg-background/80 shadow-[0_24px_64px_rgba(15,23,42,0.14)] backdrop-blur-sm",
                    isYouTubeShort
                      ? "aspect-[9/16] max-h-[calc(100dvh-15rem)] max-w-[420px]"
                      : "aspect-video max-h-[calc(100dvh-15rem)] max-w-5xl"
                  )}
                >
                  <iframe
                    src={embedUrl}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    scrolling="no"
                    className="h-full w-full border-0 bg-black"
                  />
                </div>
              ) : (
                <div className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-[22px] border border-border/45 bg-background/80 shadow-[0_24px_64px_rgba(15,23,42,0.14)] backdrop-blur-sm">
                  <video
                    src={asset.url}
                    controls
                    autoPlay
                    preload="metadata"
                    playsInline
                    className="relative z-10 h-auto max-h-[calc(100dvh-15rem)] w-full object-contain outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {asset.description ? (
            <div className="shrink-0 border-t border-border/30 p-3 md:p-4">
              <p className="line-clamp-2 text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
                {asset.description}
              </p>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
