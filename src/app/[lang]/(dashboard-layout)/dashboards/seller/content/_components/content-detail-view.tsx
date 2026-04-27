"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, GraduationCap, Megaphone, Pin, Video } from "lucide-react"

import type { SellerContentItem } from "../_lib/types"

import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Shell } from "@/components/shell"
import { VideoEmbed } from "@/components/video-embed"
import { markContentAsRead } from "../_lib/actions"

const typeConfig: Record<
  string,
  { icon: typeof Megaphone; label: string; badgeClass: string }
> = {
  ANNOUNCEMENT: {
    icon: Megaphone,
    label: "Announcement",
    badgeClass:
      "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
  },
  EDUCATIONAL_POST: {
    icon: GraduationCap,
    label: "Educational Post",
    badgeClass:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  },
  VIDEO_TUTORIAL: {
    icon: Video,
    label: "Video Tutorial",
    badgeClass:
      "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",
  },
}

const defaultTypeConfig = {
  icon: Megaphone,
  label: "Content",
  badgeClass: "bg-secondary text-secondary-foreground",
}

interface ContentDetailViewProps {
  content: SellerContentItem
}

export function ContentDetailView({ content }: ContentDetailViewProps) {
  const router = useRouter()
  const config = typeConfig[content.type] ?? defaultTypeConfig
  const TypeIcon = config.icon

  React.useEffect(() => {
    if (!content.isRead) {
      markContentAsRead(content.id)
    }
  }, [content.id, content.isRead])

  return (
    <Shell className="max-w-4xl">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/dashboards/seller/content")}
        >
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back
        </Button>
      </div>

      <Card className="overflow-hidden rounded-xl border border-border/60">
        {content.coverImage && (
          <div className="h-48 w-full overflow-hidden sm:h-56">
            <img
              src={content.coverImage}
              alt={content.title}
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <CardHeader className="px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium",
                config.badgeClass
              )}
            >
              <TypeIcon className="h-3 w-3" />
              {config.label}
            </span>
            {content.isPinned && (
              <Badge variant="outline" className="gap-1 text-amber-600">
                <Pin className="h-3 w-3" />
                Pinned
              </Badge>
            )}
          </div>
          <CardTitle className="text-xl font-semibold tracking-tight sm:text-2xl">
            {content.title}
          </CardTitle>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              {content.author.firstName} {content.author.lastName}
            </span>
            <span>&middot;</span>
            <span>{formatDate(content.createdAt)}</span>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="px-5 py-5 sm:px-6 sm:py-6">
          {content.type === "VIDEO_TUTORIAL" && content.videoUrl && (
            <div className="mb-6">
              <VideoEmbed url={content.videoUrl} title={content.title} />
            </div>
          )}

          {content.body && (
            <div
              className="prose prose-sm max-w-none dark:prose-invert"
              dangerouslySetInnerHTML={{ __html: content.body }}
            />
          )}

          {!content.body && content.type !== "VIDEO_TUTORIAL" && (
            <p className="text-sm text-muted-foreground">
              No content body available.
            </p>
          )}
        </CardContent>
      </Card>
    </Shell>
  )
}
