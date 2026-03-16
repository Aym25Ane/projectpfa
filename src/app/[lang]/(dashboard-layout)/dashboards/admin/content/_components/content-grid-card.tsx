"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  BookOpen,
  Edit,
  Eye,
  Megaphone,
  MoreVertical,
  Pin,
  PinOff,
  Trash2,
  Video,
} from "lucide-react"

import type { ContentWithAuthor } from "../types"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Icons } from "@/components/icons"
import { toggleContentPin, updateContentStatus } from "../_lib/actions"

const TYPE_CONFIG = {
  ANNOUNCEMENT: {
    label: "Announcement",
    icon: Megaphone,
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-500/10",
  },
  EDUCATIONAL_POST: {
    label: "Educational",
    icon: BookOpen,
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  VIDEO_TUTORIAL: {
    label: "Video",
    icon: Video,
    color: "text-purple-600 dark:text-purple-400",
    bg: "bg-purple-500/10",
  },
} as const

interface ContentGridCardProps {
  content: ContentWithAuthor
  onDelete: (content: ContentWithAuthor) => void
}

export function ContentGridCard({ content, onDelete }: ContentGridCardProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const typeConfig = TYPE_CONFIG[content.type as keyof typeof TYPE_CONFIG]
  const TypeIcon = typeConfig.icon

  function handleCardClick() {
    router.push(`/dashboards/admin/content/${content.id}/edit`)
  }

  function handleTogglePin(e: React.MouseEvent) {
    e.stopPropagation()
    startTransition(async () => {
      const { error } = await toggleContentPin({
        ids: [content.id],
        isPinned: !content.isPinned,
      })
      if (error) {
        toast.error(error)
        return
      }
      toast.success(content.isPinned ? "Content unpinned" : "Content pinned")
    })
  }

  function handleToggleStatus(e: React.MouseEvent) {
    e.stopPropagation()
    const newStatus = content.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"
    startTransition(async () => {
      const { error } = await updateContentStatus({
        ids: [content.id],
        status: newStatus,
      })
      if (error) {
        toast.error(error)
        return
      }
      toast.success(
        newStatus === "PUBLISHED" ? "Content published" : "Content unpublished"
      )
    })
  }

  return (
    <Card
      className="group cursor-pointer overflow-hidden transition-all hover:shadow-md hover:ring-1 hover:ring-border"
      onClick={handleCardClick}
    >
      {/* Cover image */}
      {content.coverImage && (
        <div className="relative aspect-[2/1] overflow-hidden">
          <Image
            src={content.coverImage}
            alt={content.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {/* Overlay badges */}
          <div className="absolute top-2 left-2 flex items-center gap-1.5">
            <Badge
              variant="outline"
              className="bg-background/80 backdrop-blur-sm"
            >
              <TypeIcon className="mr-1 size-3" />
              {typeConfig.label}
            </Badge>
          </div>
          {content.isPinned && (
            <div className="absolute top-2 right-2">
              <Pin className="size-4 fill-amber-500 text-amber-500" />
            </div>
          )}
        </div>
      )}

      <CardContent className="p-4">
        {/* Type badge + status (when no cover image) */}
        {!content.coverImage && (
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Badge variant="outline">
                <TypeIcon className="mr-1 size-3" />
                {typeConfig.label}
              </Badge>
              {content.isPinned && (
                <Pin className="size-3.5 fill-amber-500 text-amber-500" />
              )}
            </div>
            <Badge
              variant={content.status === "PUBLISHED" ? "default" : "secondary"}
              className="text-xs"
            >
              {content.status === "PUBLISHED" ? "Published" : "Draft"}
            </Badge>
          </div>
        )}

        {/* Status badge when cover image exists */}
        {content.coverImage && (
          <div className="mb-2 flex items-center justify-end">
            <Badge
              variant={content.status === "PUBLISHED" ? "default" : "secondary"}
              className="text-xs"
            >
              {content.status === "PUBLISHED" ? "Published" : "Draft"}
            </Badge>
          </div>
        )}

        {/* Title */}
        <h3 className="line-clamp-2 font-semibold leading-snug">
          {content.title}
        </h3>

        {/* Summary */}
        {content.summary && (
          <p className="text-muted-foreground mt-1.5 line-clamp-2 text-sm">
            {content.summary}
          </p>
        )}

        {/* Footer */}
        <div className="mt-4 flex items-center justify-between">
          <div className="text-muted-foreground flex items-center gap-2 text-xs">
            <span>
              {content.author.firstName} {content.author.lastName}
            </span>
            <span>·</span>
            <span>{format(new Date(content.createdAt), "MMM d, yyyy")}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-muted-foreground flex items-center gap-1 text-xs">
              <Eye className="size-3.5" />
              <span>{content._count.readReceipts}</span>
            </div>

            {/* Action menu */}
            <DropdownMenu>
              <DropdownMenuTrigger
                onClick={(e) => e.stopPropagation()}
                className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
              >
                <MoreVertical className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    router.push(`/dashboards/admin/content/${content.id}/edit`)
                  }}
                >
                  <Edit className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleTogglePin}
                  disabled={isPending}
                >
                  {content.isPinned ? (
                    <>
                      <PinOff className="mr-2 size-4" />
                      Unpin
                    </>
                  ) : (
                    <>
                      <Pin className="mr-2 size-4" />
                      Pin
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleToggleStatus}
                  disabled={isPending}
                >
                  {content.status === "PUBLISHED" ? (
                    <>
                      <Icons.spinner className="mr-2 size-4" />
                      Unpublish
                    </>
                  ) : (
                    <>
                      <Eye className="mr-2 size-4" />
                      Publish
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(content)
                  }}
                >
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
