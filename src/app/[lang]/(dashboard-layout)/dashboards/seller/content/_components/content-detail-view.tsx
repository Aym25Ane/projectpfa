"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Check,
  GraduationCap,
  Megaphone,
  Pin,
  Video,
} from "lucide-react"

import type { SellerContentItem } from "../_lib/queries"

import { formatDate } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Shell } from "@/components/shell"
import { VideoEmbed } from "@/components/video-embed"
import { markContentAsRead } from "../_lib/actions"

const contentTypeIcons = {
  ANNOUNCEMENT: Megaphone,
  EDUCATIONAL_POST: GraduationCap,
  VIDEO_TUTORIAL: Video,
}

const contentTypeLabels = {
  ANNOUNCEMENT: "Announcement",
  EDUCATIONAL_POST: "Educational Post",
  VIDEO_TUTORIAL: "Video Tutorial",
}

interface ContentDetailViewProps {
  content: SellerContentItem
}

export function ContentDetailView({ content }: ContentDetailViewProps) {
  const router = useRouter()
  const TypeIcon =
    contentTypeIcons[content.type as keyof typeof contentTypeIcons] ?? Megaphone
  const typeLabel =
    contentTypeLabels[content.type as keyof typeof contentTypeLabels] ??
    content.type

  // Auto-mark as read on mount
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

      <Card>
        {content.coverImage && (
          <div className="relative h-56 w-full overflow-hidden rounded-t-lg">
            <img
              src={content.coverImage}
              alt={content.title}
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <TypeIcon className="h-3 w-3" />
              {typeLabel}
            </Badge>
            {content.isPinned && (
              <Badge variant="outline" className="gap-1 text-amber-600">
                <Pin className="h-3 w-3" />
                Pinned
              </Badge>
            )}
            {content.isRead && (
              <Badge variant="outline" className="gap-1 text-green-600">
                <Check className="h-3 w-3" />
                Read
              </Badge>
            )}
          </div>
          <CardTitle className="text-2xl">{content.title}</CardTitle>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>
              By {content.author.firstName} {content.author.lastName}
            </span>
            <span>&middot;</span>
            <span>{formatDate(content.createdAt)}</span>
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="pt-6">
          {/* Video embed for video tutorials */}
          {content.type === "VIDEO_TUTORIAL" && content.videoUrl && (
            <div className="mb-6">
              <VideoEmbed url={content.videoUrl} title={content.title} />
            </div>
          )}

          {/* Rich text body */}
          {content.body && (
            <div
              className="prose prose-sm dark:prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: content.body }}
            />
          )}

          {/* If no body and no video, show a message */}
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
