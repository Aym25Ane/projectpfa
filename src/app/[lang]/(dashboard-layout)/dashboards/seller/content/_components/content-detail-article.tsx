"use client"

import { Calendar, Pin, Play, User } from "lucide-react"

import type {
  SellerContentHubDictionary,
  SellerContentItem,
} from "../_lib/types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { VideoEmbed } from "@/components/video-embed"
import { authorName, formatLongDate, getTypeMeta } from "../_lib/presentation"
import { ContentCoverPlaceholder } from "./content-cover-placeholder"

interface ContentDetailArticleProps {
  dictionary: SellerContentHubDictionary
  content: SellerContentItem
}

export function ContentDetailArticle({
  dictionary,
  content,
}: ContentDetailArticleProps) {
  const typeMeta = getTypeMeta(dictionary.labels)
  const meta = typeMeta[content.type as keyof typeof typeMeta] ?? {
    label: dictionary.labels.content,
    short: dictionary.labels.content,
    tone: "announcement",
  }
  const isVideo = content.type === "VIDEO_TUTORIAL"
  const formattedDate = formatLongDate(content.createdAt, dictionary.locale)
  const tint = content.type === "ANNOUNCEMENT" ? content.backgroundColor : null
  const author = authorName(content.author, dictionary.labels.unknownAuthor)

  return (
    <article className="flex flex-col">
      <div className="relative">
        <ContentCoverPlaceholder
          imageUrl={content.coverImage}
          alt={content.title}
          seed={content.id}
          tint={tint}
          rounded="rounded-none"
          className="h-44 w-full sm:h-56"
        />
        {isVideo ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
            <div className="relative inline-flex size-14 items-center justify-center rounded-full bg-white/90 text-black shadow-lg ring-4 ring-white/25">
              <Play className="size-6 translate-x-0.5" fill="currentColor" />
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-5 px-6 py-6 sm:px-8 sm:py-7">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                `tone-${meta.tone}`
              )}
            >
              {meta.label}
            </span>
            {content.isPinned ? (
              <Badge className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tone-pinned hover:bg-transparent">
                <Pin className="size-3" />
                {dictionary.labels.pinned}
              </Badge>
            ) : null}
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-2xl font-semibold leading-tight text-foreground sm:text-[28px]">
              {content.title}
            </h1>
            {content.summary?.trim() ? (
              <p className="text-[15px] leading-relaxed text-muted-foreground">
                {content.summary.trim()}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <User className="size-3.5" />
              <span className="font-medium text-foreground/80">{author}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              {formattedDate}
            </span>
          </div>
        </div>

        <Separator className="bg-border/70" />

        {isVideo && content.videoUrl ? (
          <div className="overflow-hidden rounded-xl border border-border/60 bg-card p-3">
            <VideoEmbed url={content.videoUrl} title={content.title} />
          </div>
        ) : null}

        {content.body ? (
          <div
            className="prose prose-sm max-w-none text-foreground/85 sm:prose-base prose-headings:font-display prose-headings:text-foreground prose-p:leading-7 prose-p:text-foreground/85 prose-strong:text-foreground prose-li:text-foreground/80"
            dangerouslySetInnerHTML={{ __html: content.body }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {dictionary.detail.noBody}
          </p>
        )}
      </div>
    </article>
  )
}
