"use client"

import { useRouter } from "next/navigation"
import { Check, GraduationCap, Megaphone, Pin, Video } from "lucide-react"

import type { SellerContentItem } from "../_lib/queries"

import { formatDate } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const contentTypeIcons = {
  ANNOUNCEMENT: Megaphone,
  EDUCATIONAL_POST: GraduationCap,
  VIDEO_TUTORIAL: Video,
}

const contentTypeLabels = {
  ANNOUNCEMENT: "Announcement",
  EDUCATIONAL_POST: "Educational",
  VIDEO_TUTORIAL: "Video Tutorial",
}

interface ContentCardProps {
  item: SellerContentItem
}

export function ContentCard({ item }: ContentCardProps) {
  const router = useRouter()
  const TypeIcon =
    contentTypeIcons[item.type as keyof typeof contentTypeIcons] ?? Megaphone
  const typeLabel =
    contentTypeLabels[item.type as keyof typeof contentTypeLabels] ?? item.type

  return (
    <Card
      className="cursor-pointer transition-colors hover:bg-muted/50"
      onClick={() => router.push(`/dashboards/seller/content/${item.id}`)}
    >
      {item.coverImage && (
        <div className="relative h-40 w-full overflow-hidden rounded-t-lg">
          <img
            src={item.coverImage}
            alt={item.title}
            className="h-full w-full object-cover"
          />
        </div>
      )}
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <TypeIcon className="h-3 w-3" />
              {typeLabel}
            </Badge>
            {item.isPinned && (
              <Badge variant="outline" className="gap-1 text-amber-600">
                <Pin className="h-3 w-3" />
                Pinned
              </Badge>
            )}
          </div>
          {item.isRead && (
            <Badge variant="outline" className="gap-1 text-green-600">
              <Check className="h-3 w-3" />
              Read
            </Badge>
          )}
        </div>
        <CardTitle className="line-clamp-2 text-lg">{item.title}</CardTitle>
        {item.summary && (
          <CardDescription className="line-clamp-2">
            {item.summary}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {item.author.firstName} {item.author.lastName}
          </span>
          <span>{formatDate(item.createdAt)}</span>
        </div>
      </CardContent>
    </Card>
  )
}
