"use client"

import React, { useState, useTransition } from "react"
import { toast } from "sonner"
import { Bookmark, Check, Copy, Download, ExternalLink, X } from "lucide-react"

import type {
  MarketingAsset,
  MarketingAssetTag,
  SellerAssetInteraction,
} from "@prisma/client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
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

  // Find if currently saved by looking at the interactions list
  const [optimisticSaved, setOptimisticSaved] = useState<boolean | null>(null)

  const isSaved =
    optimisticSaved !== null
      ? optimisticSaved
      : asset?.interactions?.some((i) => i.status === "SAVED") || false

  // Reset optimistic state when modal changes asset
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
        setOptimisticSaved(isSaved) // revert on error
        toast.error("Failed to update saved status")
      }
    })
  }

  const handleDownload = async () => {
    if (!asset) return
    try {
      await markAssetDownloaded(asset.id)

      // Attempt to download directly if possible, otherwise open in new tab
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
        // For video, also attempt a direct download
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

  const copyToClipboard = () => {
    if (!asset) return
    navigator.clipboard.writeText(asset.url)
    setCopied(true)
    toast.success("Link copied to clipboard")
    setTimeout(() => setCopied(false), 2000)
  }

  if (!asset) return null

  return (
    <Dialog open={!!asset} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl lg:max-w-5xl w-[95vw] sm:w-[90vw] p-0 overflow-hidden bg-background rounded-2xl md:rounded-3xl border border-border/50 shadow-2xl focus:outline-none flex flex-col max-h-[95dvh] md:max-h-[90dvh] [&>button:last-child]:hidden">
        {/* Header: Title & Close */}
        <div className="flex items-start justify-between px-4 md:px-8 pt-4 md:pt-8 pb-3 md:pb-5 shrink-0 bg-background z-10 border-b border-border/40">
          <DialogTitle className="text-xl md:text-2xl font-bold tracking-tight text-foreground pr-4 leading-tight">
            {asset.title || "Untitled Asset"}
          </DialogTitle>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="rounded-full h-8 w-8 -mr-2 -mt-1 text-muted-foreground hover:bg-muted/80 transition-colors"
          >
            <X className="h-5 w-5" />
            <span className="sr-only">Close</span>
          </Button>
        </div>

        <ScrollArea className="flex-1 w-full overflow-y-auto">
          <div className="flex flex-col w-full">
            {/* Media - Edge to edge */}
            <div className="w-full bg-black/5 dark:bg-black/40 flex items-center justify-center relative overflow-hidden backdrop-blur-md">
              {asset.type === "IMAGE" ? (
                <img
                  src={asset.url}
                  alt={asset.title || "Asset Preview"}
                  className="w-full h-auto max-h-[50vh] sm:max-h-[60vh] md:max-h-[70vh] object-contain transition-opacity duration-300"
                />
              ) : asset.url.includes("youtube.com/") ||
                asset.url.includes("youtu.be/") ||
                asset.url.includes("vimeo.com/") ? (
                <iframe
                  src={
                    asset.url.includes("youtube.com/watch?v=")
                      ? asset.url.replace("watch?v=", "embed/").split("&")[0]
                      : asset.url.includes("youtu.be/")
                        ? asset.url.replace("youtu.be/", "youtube.com/embed/")
                        : asset.url.includes("vimeo.com/")
                          ? asset.url.replace(
                              "vimeo.com/",
                              "player.vimeo.com/video/"
                            )
                          : asset.url
                  }
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-[40vh] sm:h-[50vh] md:h-[60vh] max-h-[70vh] bg-black"
                />
              ) : (
                <video
                  src={asset.url}
                  controls
                  autoPlay
                  preload="metadata"
                  playsInline
                  className="w-full h-auto max-h-[50vh] sm:max-h-[60vh] md:max-h-[70vh] object-contain outline-none bg-black/80 rounded-none shadow-inner"
                  style={{ backdropFilter: "blur(20px)" }}
                />
              )}
            </div>

            {/* Description & Tags */}
            <div className="p-4 md:p-8 space-y-5">
              {asset.description && (
                <p className="text-muted-foreground text-[15px] leading-relaxed whitespace-pre-wrap">
                  {asset.description}
                </p>
              )}

              {asset.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {asset.tags.map((t) => (
                    <Badge
                      key={t.tag.id}
                      variant="secondary"
                      className="font-medium bg-secondary/50 hover:bg-secondary/70 text-secondary-foreground rounded-full px-3 py-1 text-xs transition-colors"
                    >
                      {t.tag.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        {/* Footer Actions */}
        <div className="p-4 md:px-8 md:py-6 bg-background/95 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 border-t border-border/40 flex flex-col sm:flex-row gap-3 shrink-0 z-10 shadow-[0_-4px_24px_rgba(0,0,0,0.02)]">
          <Button
            variant={isSaved ? "default" : "secondary"}
            size="lg"
            disabled={isPending}
            onClick={handleToggleSave}
            className="flex-1 h-12 md:h-14 text-[15px] font-semibold rounded-2xl shadow-sm transition-transform active:scale-95"
          >
            <Bookmark
              className={`mr-2 h-5 w-5 ${isSaved ? "fill-current" : ""}`}
            />
            {isSaved ? "Saved" : "Save"}
          </Button>

          <Button
            onClick={handleDownload}
            size="lg"
            className="flex-1 h-12 md:h-14 text-[15px] font-semibold rounded-2xl shadow-sm transition-transform active:scale-95 hover:opacity-90"
          >
            {asset.type === "IMAGE" ? (
              <Download className="mr-2 h-5 w-5" />
            ) : (
              <ExternalLink className="mr-2 h-5 w-5" />
            )}
            {asset.type === "IMAGE" ? "Download Image" : "Open Video"}
          </Button>

          <Button
            variant="secondary"
            size="lg"
            onClick={copyToClipboard}
            className="flex-1 h-12 md:h-14 text-[15px] font-semibold rounded-2xl shadow-sm bg-secondary/80 hover:bg-secondary transition-transform active:scale-95"
          >
            {copied ? (
              <>
                <Check className="mr-2 h-5 w-5 text-emerald-600 dark:text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-500">
                  Link Copied
                </span>
              </>
            ) : (
              <>
                <Copy className="mr-2 h-5 w-5" />
                Copy Link
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
