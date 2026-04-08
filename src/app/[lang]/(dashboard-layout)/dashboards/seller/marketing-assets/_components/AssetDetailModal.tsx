"use client"

import React, { useState, useTransition } from "react"
import { toast } from "sonner"
import { Bookmark, Check, Copy, Download, ExternalLink, X } from "lucide-react"

import type {
  MarketingAsset,
  MarketingAssetTag,
  SellerAssetInteraction,
} from "@prisma/client"

import { cn } from "@/lib/utils"
import { getMarketingVideoMetadata } from "@/lib/youtube"

import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { markAssetDownloaded, toggleSaveMarketingAsset } from "../_lib/actions"

type AssetWithRelations = MarketingAsset & {
  tags: { tag: MarketingAssetTag }[]
  interactions?: SellerAssetInteraction[]
}

export default function AssetDetailModal({
  asset,
  onClose,
}: {
  asset: AssetWithRelations | null
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [optimisticSaved, setOptimisticSaved] = useState<boolean | null>(null)

  const isSaved =
    optimisticSaved !== null
      ? optimisticSaved
      : asset?.interactions?.some((i) => i.status === "SAVED") || false

  React.useEffect(() => {
    setOptimisticSaved(null)
  }, [asset?.id])

  const handleToggleSave = () => {
    if (!asset) return
    const newSavedState = !isSaved
    setOptimisticSaved(newSavedState)
    startTransition(async () => {
      try {
        await toggleSaveMarketingAsset(asset.id)
        toast.success(
          newSavedState ? "Asset saved to your library" : "Removed from saved"
        )
      } catch (_error) {
        setOptimisticSaved(isSaved)
        toast.error("Failed to update saved status")
      }
    })
  }

  const handleDownload = async () => {
    if (!asset) return
    try {
      await markAssetDownloaded(asset.id)

      if (asset.type === "IMAGE") {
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
      } else {
        const a = document.createElement("a")
        a.href = asset.url
        a.download = asset.title || "marketing-video.mp4"
        a.target = "_blank"
        document.body.appendChild(a)
        a.click()
        a.remove()
      }

      toast.success("Download started")
    } catch (_e) {
      window.open(asset.url, "_blank")
      toast.success("Opened in new tab")
    }
  }

  const handleOpenVideo = () => {
    if (!asset) return
    window.open(asset.url, "_blank")
  }

  const copyToClipboard = () => {
    if (!asset) return
    navigator.clipboard.writeText(asset.url)
    setCopied(true)
    toast.success("Link copied to clipboard")
    setTimeout(() => setCopied(false), 2000)
  }

  if (!asset) return null

  const videoMetadata =
    asset.type === "VIDEO" ? getMarketingVideoMetadata(asset.url) : null
  const embedUrl = videoMetadata?.videoEmbedUrl
  const isYouTubeShort = Boolean(videoMetadata?.isShort)
  const mediaPoster =
    asset.thumbnailUrl || videoMetadata?.videoThumbnail || null

  const ActionButtons = ({ layout }: { layout: "header" | "footer" }) => {
    const isHeader = layout === "header"

    return (
      <div
        className={`flex items-center gap-1 ${
          isHeader ? "hidden md:flex" : "flex md:hidden"
        }`}
      >
        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={handleToggleSave}
                disabled={isPending}
                className={`inline-flex items-center justify-center rounded-xl transition-all duration-200 active:scale-90 ${
                  isHeader
                    ? "h-9 w-9 hover:bg-muted/80"
                    : "h-11 w-11 rounded-2xl bg-muted/60 hover:bg-muted"
                } ${
                  isSaved
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Bookmark
                  className={`h-[18px] w-[18px] ${isSaved ? "fill-current" : ""}`}
                />
              </button>
            </TooltipTrigger>
            {isHeader && (
              <TooltipContent side="bottom" className="text-xs">
                {isSaved ? "Unsave" : "Save"}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>

        {asset.type === "IMAGE" ? (
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleDownload}
                  className={`inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground transition-all duration-200 active:scale-90 ${
                    isHeader
                      ? "h-9 w-9 hover:bg-muted/80"
                      : "h-11 w-11 rounded-2xl bg-muted/60 hover:bg-muted"
                  }`}
                >
                  <Download className="h-[18px] w-[18px]" />
                </button>
              </TooltipTrigger>
              {isHeader && (
                <TooltipContent side="bottom" className="text-xs">
                  Download
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        ) : (
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleOpenVideo}
                  className={`inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground transition-all duration-200 active:scale-90 ${
                    isHeader
                      ? "h-9 w-9 hover:bg-muted/80"
                      : "h-11 w-11 rounded-2xl bg-muted/60 hover:bg-muted"
                  }`}
                >
                  <ExternalLink className="h-[18px] w-[18px]" />
                </button>
              </TooltipTrigger>
              {isHeader && (
                <TooltipContent side="bottom" className="text-xs">
                  Open Video
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        )}

        <TooltipProvider delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={copyToClipboard}
                className={`inline-flex items-center justify-center rounded-xl transition-all duration-200 active:scale-90 ${
                  isHeader
                    ? "h-9 w-9 hover:bg-muted/80"
                    : "h-11 w-11 rounded-2xl bg-muted/60 hover:bg-muted"
                } ${
                  copied
                    ? "text-emerald-600 dark:text-emerald-500"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {copied ? (
                  <Check className="h-[18px] w-[18px]" />
                ) : (
                  <Copy className="h-[18px] w-[18px]" />
                )}
              </button>
            </TooltipTrigger>
            {isHeader && (
              <TooltipContent side="bottom" className="text-xs">
                {copied ? "Copied!" : "Copy Link"}
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>

        {asset.type === "VIDEO" && (
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={handleDownload}
                  className={`inline-flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground transition-all duration-200 active:scale-90 ${
                    isHeader
                      ? "h-9 w-9 hover:bg-muted/80"
                      : "h-11 w-11 rounded-2xl bg-muted/60 hover:bg-muted"
                  }`}
                >
                  <Download className="h-[18px] w-[18px]" />
                </button>
              </TooltipTrigger>
              {isHeader && (
                <TooltipContent side="bottom" className="text-xs">
                  Download
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
    )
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
          <div className="flex items-center gap-2.5 min-w-0 pr-3">
            <DialogTitle className="text-lg md:text-xl font-semibold tracking-tight text-foreground leading-tight truncate">
              {asset.title || "Untitled Asset"}
            </DialogTitle>
            {isYouTubeShort && (
              <span className="shrink-0 inline-flex items-center rounded-md bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Shorts
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <ActionButtons layout="header" />
            <button
              onClick={onClose}
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors ml-1"
            >
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </button>
          </div>
        </div>

        <ScrollArea className="flex-1 w-full overflow-y-auto">
          <div className="flex flex-col w-full">
            <div className="relative w-full overflow-hidden">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-muted/45 via-muted/10 to-muted/45" />
              {mediaPoster ? (
                <img
                  src={mediaPoster}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-3xl"
                />
              ) : null}

              <div className="relative px-3 py-4 sm:px-4 md:px-6 md:py-6">
                {asset.type === "IMAGE" ? (
                  <div className="relative mx-auto w-full max-w-5xl overflow-hidden rounded-[22px] border border-border/45 bg-background/85 shadow-[0_24px_64px_rgba(15,23,42,0.12)] backdrop-blur-sm">
                    <img
                      src={asset.url}
                      alt={asset.title || "Asset Preview"}
                      className="w-full h-auto max-h-[72vh] object-contain transition-opacity duration-300"
                    />
                  </div>
                ) : embedUrl ? (
                  <div
                    className={cn(
                      "relative mx-auto w-full overflow-hidden rounded-[22px] border border-border/45 bg-background/80 shadow-[0_24px_64px_rgba(15,23,42,0.14)] backdrop-blur-sm",
                      isYouTubeShort
                        ? "aspect-[9/16] max-h-[72vh] max-w-[420px]"
                        : "aspect-video max-h-[72vh] max-w-5xl"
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
                    {mediaPoster ? (
                      <img
                        src={mediaPoster}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
                      />
                    ) : null}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-black/20" />
                    <video
                      src={asset.url}
                      controls
                      autoPlay
                      preload="metadata"
                      playsInline
                      className="relative z-10 h-auto max-h-[72vh] w-full object-contain outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 md:p-6 space-y-4">
              {asset.description && (
                <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
                  {asset.description}
                </p>
              )}

              {asset.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {asset.tags.map((t) => (
                    <Badge
                      key={t.tag.id}
                      variant="secondary"
                      className="font-medium bg-secondary/50 hover:bg-secondary/70 text-secondary-foreground rounded-full px-2.5 py-0.5 text-[11px] transition-colors"
                    >
                      {t.tag.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        <div className="px-4 py-3 bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 border-t border-border/30 flex items-center justify-center gap-2 shrink-0 z-10">
          <ActionButtons layout="footer" />
        </div>
      </DialogContent>
    </Dialog>
  )
}
