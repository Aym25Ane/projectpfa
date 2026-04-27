"use client"

import { useRouter } from "next/navigation"
import {
  ChevronRight,
  Circle,
  GraduationCap,
  Megaphone,
  Pin,
  Video,
} from "lucide-react"

import type { SellerContentItem } from "../_lib/types"

import { formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"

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
    label: "Educational",
    badgeClass:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  },
  VIDEO_TUTORIAL: {
    icon: Video,
    label: "Video",
    badgeClass:
      "bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-400",
  },
}

const defaultTypeConfig = {
  icon: Megaphone,
  label: "Content",
  badgeClass: "bg-secondary text-secondary-foreground",
}

interface ContentCardProps {
  item: SellerContentItem
}

function getHexColor(hexColor: string | null): string | null {
  if (!hexColor || !/^#[0-9A-Fa-f]{6}$/.test(hexColor)) {
    return null
  }

  return hexColor
}

function getDescription(item: SellerContentItem) {
  if (item.summary?.trim()) {
    return item.summary.trim()
  }
  if (!item.body) {
    return ""
  }

  return item.body
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function ContentCard({ item }: ContentCardProps) {
  const router = useRouter()
  const config = typeConfig[item.type] ?? defaultTypeConfig
  const TypeIcon = config.icon
  const description = getDescription(item)
  const adminSelectedColor =
    item.type === "ANNOUNCEMENT" ? getHexColor(item.backgroundColor) : null

  return (
    <button
      type="button"
      className={cn(
        "group relative w-full overflow-hidden rounded-lg px-3 py-3 text-left",
        "transition-colors duration-150",
        !adminSelectedColor && "hover:bg-muted/60",
        item.isPinned && !adminSelectedColor && "bg-muted/30"
      )}
      onClick={() => router.push(`/dashboards/seller/content/${item.id}`)}
    >
      {adminSelectedColor ? (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-150 group-hover:opacity-90"
          style={{ backgroundColor: adminSelectedColor }}
        />
      ) : null}

      <div className="relative z-10 flex w-full items-center gap-3">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
          {item.coverImage ? (
            <img
              src={item.coverImage}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <TypeIcon className="h-5 w-5 text-muted-foreground" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "truncate text-sm font-medium leading-snug",
                !item.isRead && "text-foreground",
                item.isRead && "text-foreground/70"
              )}
            >
              {item.title}
            </span>
            {item.isPinned && (
              <Pin className="h-3 w-3 shrink-0 text-amber-500" />
            )}
            {!item.isRead && (
              <Circle className="h-2 w-2 shrink-0 fill-primary text-primary" />
            )}
          </div>
          {description ? (
            <p className="mt-0.5 line-clamp-1 text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground/70">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium leading-none",
                config.badgeClass
              )}
            >
              {config.label}
            </span>
            <span>
              {formatDate(item.createdAt, { month: "short", day: "numeric" })}
            </span>
            <span className="opacity-50">&middot;</span>
            <span className="truncate">
              {item.author.firstName} {item.author.lastName}
            </span>
          </div>
        </div>

        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/40 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-muted-foreground/70" />
      </div>
    </button>
  )
}
