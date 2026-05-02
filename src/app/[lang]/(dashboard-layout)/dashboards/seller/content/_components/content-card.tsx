"use client"

import { Pin, PlayCircle } from "lucide-react"

import type {
  SellerContentHubDictionary,
  SellerContentItem,
} from "../_lib/types"

import { cn } from "@/lib/utils"

import {
  authorName,
  formatRelativeDate,
  getTypeMeta,
} from "../_lib/presentation"
import { ContentCoverPlaceholder } from "./content-cover-placeholder"

interface ContentCardProps {
  dictionary: SellerContentHubDictionary
  item: SellerContentItem
  selected?: boolean
  onSelect?: (item: SellerContentItem) => void
}

function getHexColor(hexColor: string | null): string | null {
  if (!hexColor || !/^#[0-9A-Fa-f]{6}$/.test(hexColor)) {
    return null
  }

  return hexColor
}

function getReadableTextColor(hexColor: string) {
  const normalized = hexColor.slice(1)
  const red = Number.parseInt(normalized.slice(0, 2), 16)
  const green = Number.parseInt(normalized.slice(2, 4), 16)
  const blue = Number.parseInt(normalized.slice(4, 6), 16)
  const brightness = (red * 299 + green * 587 + blue * 114) / 1000

  return brightness >= 160 ? "#111827" : "#F9FAFB"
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

export function ContentCard({
  dictionary,
  item,
  selected = false,
  onSelect,
}: ContentCardProps) {
  const typeMeta = getTypeMeta(dictionary.labels)
  const meta = typeMeta[item.type as keyof typeof typeMeta] ?? {
    label: dictionary.labels.content,
    short: dictionary.labels.content,
    tone: "announcement",
  }
  const description = getDescription(item)
  const adminSelectedColor =
    item.type === "ANNOUNCEMENT" ? getHexColor(item.backgroundColor) : null
  const readableTextColor = adminSelectedColor
    ? getReadableTextColor(adminSelectedColor)
    : null
  const isVideo = item.type === "VIDEO_TUTORIAL"
  const author = authorName(item.author, dictionary.labels.unknownAuthor)
  const relativeDate = formatRelativeDate(item.createdAt, dictionary)

  return (
    <button
      type="button"
      style={
        adminSelectedColor ? { backgroundColor: adminSelectedColor } : undefined
      }
      className={cn(
        "group relative flex w-full gap-4 rounded-xl border border-border/60 bg-card p-3 text-left transition-all hover:border-border hover:shadow-[0_2px_12px_-4px_color-mix(in_oklab,var(--color-foreground)_15%,transparent)]",
        selected && "border-primary/50 shadow-[0_0_0_1px_var(--color-primary)]",
        item.isPinned &&
          "before:absolute before:bottom-3 before:left-0 before:top-3 before:w-[3px] before:rounded-r-full before:bg-amber-500/80"
      )}
      onClick={() => onSelect?.(item)}
    >
      <div className="relative shrink-0">
        <ContentCoverPlaceholder
          imageUrl={item.coverImage}
          alt={item.title}
          seed={item.id}
          tint={adminSelectedColor}
          className="h-16 w-20 sm:h-[72px] sm:w-[96px]"
        />
        {isVideo ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <PlayCircle
              className="size-7 text-white drop-shadow"
              strokeWidth={1.5}
            />
          </div>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
              `tone-${meta.tone}`
            )}
            style={
              readableTextColor
                ? {
                    backgroundColor:
                      readableTextColor === "#111827"
                        ? "rgba(15, 23, 42, 0.08)"
                        : "rgba(255, 255, 255, 0.16)",
                    borderColor:
                      readableTextColor === "#111827"
                        ? "rgba(15, 23, 42, 0.14)"
                        : "rgba(255, 255, 255, 0.2)",
                    color: readableTextColor,
                  }
                : undefined
            }
          >
            {meta.short}
          </span>
          {item.isPinned ? (
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider tone-pinned">
              <Pin className="size-3" />
              {dictionary.labels.pinned}
            </span>
          ) : null}
          {!item.isRead ? (
            <span
              className="ml-0.5 inline-block size-1.5 rounded-full bg-primary"
              aria-label={dictionary.labels.unread}
            />
          ) : null}
        </div>

        <h3
          className={cn(
            "mt-1.5 line-clamp-1 text-[15px] leading-snug",
            !item.isRead
              ? "font-semibold text-foreground"
              : "font-medium text-foreground/85"
          )}
          style={readableTextColor ? { color: readableTextColor } : undefined}
        >
          {item.title}
        </h3>
        {description ? (
          <p
            className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground"
            style={
              readableTextColor
                ? { color: readableTextColor, opacity: 0.82 }
                : undefined
            }
          >
            {description}
          </p>
        ) : null}

        <div
          className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground"
          style={
            readableTextColor
              ? { color: readableTextColor, opacity: 0.72 }
              : undefined
          }
        >
          <span
            className="font-medium text-foreground/70"
            style={
              readableTextColor
                ? { color: readableTextColor, opacity: 0.92 }
                : undefined
            }
          >
            {author}
          </span>
          <span className="size-0.5 rounded-full bg-muted-foreground/50" />
          <span>{relativeDate}</span>
        </div>
      </div>
    </button>
  )
}
