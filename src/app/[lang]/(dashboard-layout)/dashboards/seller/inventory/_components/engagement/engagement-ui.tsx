"use client"

import * as React from "react"
import {
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
  ThumbsUp,
  Trash2,
  Users,
} from "lucide-react"

import { cn, formatDistance } from "@/lib/utils"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Textarea } from "@/components/ui/textarea"

export interface LikeViewer {
  id: string
  name: string
  avatar: string | null
  createdAt: Date
  isViewer: boolean
}

export interface CommentEntry {
  id: number
  content: string
  createdAt: Date
  author: {
    id: string
    name: string
    avatar: string | null
  }
  viewerCanDelete: boolean
}

export type CommentSortOrder = "newest" | "oldest"

export const COMMENT_LIMIT = 500

export function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  )
}

export function mergeLikeViewers(
  existing: LikeViewer[],
  incoming: LikeViewer[]
) {
  const map = new Map<string, LikeViewer>()
  for (const entry of [...incoming, ...existing]) {
    map.set(entry.id, entry)
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

export function mergeCommentEntries(
  existing: CommentEntry[],
  incoming: CommentEntry[]
) {
  const map = new Map<number, CommentEntry>()
  for (const comment of [...incoming, ...existing]) {
    map.set(comment.id, comment)
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

export function sortComments(
  comments: CommentEntry[],
  order: CommentSortOrder
): CommentEntry[] {
  if (order === "newest") {
    return comments
  }

  return [...comments].reverse()
}

interface EngagementOverlayShellProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isDesktop: boolean
  title: string
  subtitle: string
  countLabel: string
  icon: React.ReactNode
  children: React.ReactNode
  toolbar?: React.ReactNode
  footer?: React.ReactNode
  dialogClassName?: string
  drawerClassName?: string
}

export function EngagementOverlayShell({
  open,
  onOpenChange,
  isDesktop,
  title,
  subtitle,
  countLabel,
  icon,
  children,
  toolbar,
  footer,
  dialogClassName,
  drawerClassName,
}: EngagementOverlayShellProps) {
  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null)
  const scrollTopRef = React.useRef(0)

  React.useEffect(() => {
    if (!open) {
      return
    }

    const frame = window.requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollTopRef.current
      }
    })

    return () => window.cancelAnimationFrame(frame)
  }, [open])

  const shell = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border/70 bg-gradient-to-b from-muted/40 to-background px-5 py-4 md:px-6">
        <div className="flex items-start justify-between gap-3 pe-12">
          <div className="space-y-1 text-start">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {icon}
              <span>{subtitle}</span>
            </p>
            <h3 className="text-lg font-semibold leading-tight text-foreground">
              {title}
            </h3>
          </div>
          <Badge className="h-8 rounded-full border border-border/70 bg-background/95 px-3 text-xs text-foreground shadow-sm">
            {countLabel}
          </Badge>
        </div>
        {toolbar ? <div className="mt-3">{toolbar}</div> : null}
      </div>

      <div
        ref={scrollContainerRef}
        onScroll={(event) => {
          scrollTopRef.current = event.currentTarget.scrollTop
        }}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4 md:px-6"
      >
        {children}
      </div>

      {footer ? (
        <div
          className="border-t border-border/70 bg-background/95 px-5 py-3 supports-[backdrop-filter]:bg-background/85 md:px-6"
          style={{
            paddingBottom: "calc(env(safe-area-inset-bottom) + 0.75rem)",
          }}
        >
          {footer}
        </div>
      ) : null}
    </div>
  )

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "overflow-hidden p-0 sm:max-h-[88vh] sm:max-w-2xl",
            dialogClassName
          )}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {shell}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className={cn(
          "flex h-[88dvh] max-h-[88dvh] flex-col overflow-hidden",
          drawerClassName
        )}
      >
        <DrawerHeader className="sr-only">
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        {shell}
      </DrawerContent>
    </Drawer>
  )
}

interface EngagementLikesListProps {
  likes: LikeViewer[]
  isLoading: boolean
  totalCount?: number
  loadingLabel: string
  emptyTitle: string
  emptyDescription: string
  viewerLabel: string
}

export function EngagementLikesList({
  likes,
  isLoading,
  totalCount,
  loadingLabel,
  emptyTitle,
  emptyDescription,
  viewerLabel,
}: EngagementLikesListProps) {
  if (typeof totalCount === "number" && totalCount <= 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Users className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p>
      </div>
    )
  }

  if (isLoading && likes.length === 0) {
    return (
      <div className="space-y-3" aria-label={loadingLabel}>
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={`likes-skeleton-${index}`}
            className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-3"
          >
            <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3.5 w-28 animate-pulse rounded-full bg-muted" />
              <div className="h-3 w-20 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (likes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Users className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {likes.map((entry) => {
        const displayName = entry.isViewer ? viewerLabel : entry.name

        return (
          <div
            key={`${entry.id}-${entry.createdAt.toString()}`}
            className="group flex items-center gap-3 rounded-xl border border-border/60 bg-card/70 px-3 py-2.5 transition-colors hover:border-primary/35 hover:bg-muted/30"
          >
            <Avatar className="h-9 w-9">
              {entry.avatar ? (
                <AvatarImage src={entry.avatar} alt={displayName} />
              ) : (
                <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
              )}
            </Avatar>
            <div className="min-w-0 flex-1 text-start">
              <p className="truncate text-sm font-semibold text-foreground">
                {displayName}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDistance(new Date(entry.createdAt))}
              </p>
            </div>
            <ThumbsUp className="h-4 w-4 text-primary/80" />
          </div>
        )
      })}
    </div>
  )
}

interface EngagementCommentsListProps {
  comments: CommentEntry[]
  sortOrder: CommentSortOrder
  totalCount?: number
  viewerId: string
  youLabel: string
  unknownLabel: string
  isLoading: boolean
  loadingLabel: string
  emptyTitle: string
  emptyDescription: string
  deleteLabel: string
  deletingId: number | null
  onDeleteRequest: (comment: CommentEntry) => void
}

export function EngagementCommentsList({
  comments,
  sortOrder,
  totalCount,
  viewerId,
  youLabel,
  unknownLabel,
  isLoading,
  loadingLabel,
  emptyTitle,
  emptyDescription,
  deleteLabel,
  deletingId,
  onDeleteRequest,
}: EngagementCommentsListProps) {
  const orderedComments = React.useMemo(
    () => sortComments(comments, sortOrder),
    [comments, sortOrder]
  )

  if (typeof totalCount === "number" && totalCount <= 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MessageCircle className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p>
      </div>
    )
  }

  if (isLoading && comments.length === 0) {
    return (
      <div className="space-y-3" aria-label={loadingLabel}>
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={`comments-skeleton-${index}`}
            className="rounded-2xl border border-border/60 bg-muted/30 p-4"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
              <div className="space-y-2">
                <div className="h-3.5 w-24 animate-pulse rounded-full bg-muted" />
                <div className="h-3 w-20 animate-pulse rounded-full bg-muted" />
              </div>
            </div>
            <div className="mt-3 space-y-2">
              <div className="h-3 w-full animate-pulse rounded-full bg-muted" />
              <div className="h-3 w-2/3 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (comments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MessageCircle className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{emptyDescription}</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {orderedComments.map((comment) => {
        const displayName =
          comment.author.id === viewerId
            ? youLabel
            : comment.author.name || unknownLabel

        return (
          <article
            key={comment.id}
            className="group relative rounded-2xl border border-border/60 bg-card/80 p-4 ps-5 transition-all hover:border-primary/35 hover:bg-muted/30"
          >
            <span className="absolute inset-y-5 start-0 w-0.5 rounded-full bg-primary/35" />
            <div className="flex gap-3 rtl:flex-row-reverse">
              <Avatar className="h-9 w-9 flex-none">
                {comment.author.avatar ? (
                  <AvatarImage src={comment.author.avatar} alt={displayName} />
                ) : (
                  <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
                )}
              </Avatar>

              <div className="min-w-0 flex-1 space-y-2 text-start">
                <div className="flex items-start justify-between gap-3 rtl:flex-row-reverse">
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {displayName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistance(new Date(comment.createdAt))}
                    </p>
                  </div>

                  {comment.viewerCanDelete ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => onDeleteRequest(comment)}
                      disabled={deletingId === comment.id}
                      aria-label={deleteLabel}
                      title={deleteLabel}
                    >
                      {deletingId === comment.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  ) : null}
                </div>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {comment.content}
                </p>
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

interface EngagementCommentComposerProps {
  value: string
  onChange: (value: string) => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  isSubmitting: boolean
  placeholder: string
  submitLabel: string
  submittingLabel: string
  remainingLabel: string
  avatarName: string
  avatarImage: string | null
  maxLength?: number
}

export function EngagementCommentComposer({
  value,
  onChange,
  onSubmit,
  isSubmitting,
  placeholder,
  submitLabel,
  submittingLabel,
  remainingLabel,
  avatarName,
  avatarImage,
  maxLength = COMMENT_LIMIT,
}: EngagementCommentComposerProps) {
  const remaining = Math.max(0, maxLength - value.length)
  const percent = Math.min(100, (value.length / maxLength) * 100)
  const isNearLimit = remaining <= 50

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-border/70 bg-gradient-to-b from-muted/30 to-background p-4"
    >
      <div className="flex gap-3 rtl:flex-row-reverse">
        <Avatar className="h-10 w-10 flex-none">
          {avatarImage ? (
            <AvatarImage src={avatarImage} alt={avatarName} />
          ) : (
            <AvatarFallback>{getInitials(avatarName)}</AvatarFallback>
          )}
        </Avatar>

        <div className="relative min-w-0 flex-1">
          <Textarea
            placeholder={placeholder}
            value={value}
            onChange={(event) => {
              if (event.target.value.length <= maxLength) {
                onChange(event.target.value)
              }
            }}
            maxLength={maxLength}
            rows={4}
            className="min-h-[124px] resize-none rounded-xl border-border/70 bg-background/90 pb-14 pe-28"
            aria-label={placeholder}
          />

          <Button
            type="submit"
            size="sm"
            disabled={isSubmitting || value.trim().length === 0}
            className="absolute bottom-3 end-3 h-8 rounded-full px-3 shadow-sm"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span className="ms-1 hidden sm:inline">
              {isSubmitting ? submittingLabel : submitLabel}
            </span>
          </Button>

          <div className="pointer-events-none absolute inset-x-3 bottom-3">
            <div className="h-1.5 rounded-full bg-muted/70">
              <div
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  isNearLimit ? "bg-destructive" : "bg-primary/75"
                )}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <p
        className={cn(
          "mt-2 text-xs text-muted-foreground",
          isNearLimit && "text-destructive"
        )}
      >
        {remainingLabel.replace("{count}", remaining.toString())}
      </p>
    </form>
  )
}

interface EngagementSortToggleProps {
  value: CommentSortOrder
  onValueChange: (value: CommentSortOrder) => void
  sortedByLabel: string
  newestLabel: string
  oldestLabel: string
}

export function EngagementSortToggle({
  value,
  onValueChange,
  sortedByLabel,
  newestLabel,
  oldestLabel,
}: EngagementSortToggleProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2">
      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5" />
        {sortedByLabel}
      </p>
      <div className="inline-flex items-center gap-1 rounded-lg bg-background p-1 shadow-xs">
        <Button
          type="button"
          size="sm"
          variant={value === "newest" ? "secondary" : "ghost"}
          className="h-7 rounded-md px-2.5 text-xs"
          onClick={() => onValueChange("newest")}
        >
          {newestLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={value === "oldest" ? "secondary" : "ghost"}
          className="h-7 rounded-md px-2.5 text-xs"
          onClick={() => onValueChange("oldest")}
        >
          {oldestLabel}
        </Button>
      </div>
    </div>
  )
}

interface DeleteCommentDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  cancelLabel: string
  confirmLabel: string
  isPending: boolean
  onConfirm: () => void
}

export function DeleteCommentDialog({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel,
  confirmLabel,
  isPending,
  onConfirm,
}: DeleteCommentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={false}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              confirmLabel
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
