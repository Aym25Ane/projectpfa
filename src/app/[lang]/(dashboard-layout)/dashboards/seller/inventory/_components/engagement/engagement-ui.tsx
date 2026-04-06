"use client"

import * as React from "react"
import Image from "next/image"
import {
  Loader2,
  MessageCircle,
  Send,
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
      <div className="py-8 text-center">
        <MessageCircle className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
        <p className="text-sm font-medium text-muted-foreground">
          {emptyTitle}
        </p>
        <p className="mt-1 text-xs text-muted-foreground/70">
          {emptyDescription}
        </p>
      </div>
    )
  }

  if (isLoading && comments.length === 0) {
    return (
      <div className="space-y-4" aria-label={loadingLabel}>
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={`comments-skeleton-${index}`} className="flex gap-2.5">
            <div className="h-8 w-8 flex-none animate-pulse rounded-full bg-muted" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-3 w-20 animate-pulse rounded bg-muted" />
              <div className="rounded-xl bg-muted/60">
                <div className="h-3 w-full animate-pulse rounded bg-muted" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (comments.length === 0) {
    return (
      <div className="py-8 text-center">
        <MessageCircle className="mx-auto mb-2 h-8 w-8 text-muted-foreground/40" />
        <p className="text-sm font-medium text-muted-foreground">
          {emptyTitle}
        </p>
        <p className="mt-1 text-xs text-muted-foreground/70">
          {emptyDescription}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {orderedComments.map((comment) => {
        const displayName =
          comment.author.id === viewerId
            ? youLabel
            : comment.author.name || unknownLabel

        return (
          <div key={comment.id} className="group flex gap-2.5">
            <Avatar className="h-8 w-8 flex-none">
              {comment.author.avatar ? (
                <AvatarImage src={comment.author.avatar} alt={displayName} />
              ) : (
                <AvatarFallback className="text-xs">
                  {getInitials(displayName)}
                </AvatarFallback>
              )}
            </Avatar>

            <div className="min-w-0 flex-1">
              <div className="relative rounded-2xl bg-muted/60 px-3 py-2">
                <p className="text-[13px] font-semibold leading-tight text-foreground pe-6">
                  {displayName}
                </p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-foreground/85 whitespace-pre-wrap break-words">
                  {comment.content}
                </p>

                {comment.viewerCanDelete && (
                  <button
                    type="button"
                    className="absolute end-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground/50 transition-colors hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => onDeleteRequest(comment)}
                    disabled={deletingId === comment.id}
                    aria-label={deleteLabel}
                    title={deleteLabel}
                  >
                    {deletingId === comment.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                  </button>
                )}
              </div>

              <div className="mt-0.5 px-1">
                <span className="text-[11px] text-muted-foreground/60">
                  {formatDistance(new Date(comment.createdAt))}
                </span>
              </div>
            </div>
          </div>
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
  avatarName,
  avatarImage,
  maxLength = COMMENT_LIMIT,
}: EngagementCommentComposerProps) {
  return (
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <Avatar className="h-8 w-8 flex-none">
        {avatarImage ? (
          <AvatarImage src={avatarImage} alt={avatarName} />
        ) : (
          <AvatarFallback className="text-xs">
            {getInitials(avatarName)}
          </AvatarFallback>
        )}
      </Avatar>

      <div className="relative min-w-0 flex-1">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(event) => {
            if (event.target.value.length <= maxLength) {
              onChange(event.target.value)
            }
          }}
          maxLength={maxLength}
          className="h-9 w-full rounded-full border border-border/60 bg-muted/50 px-4 pr-10 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/30"
          aria-label={placeholder}
          disabled={isSubmitting}
        />
        <button
          type="submit"
          disabled={isSubmitting || value.trim().length === 0}
          className="absolute end-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary disabled:opacity-40 disabled:hover:text-muted-foreground"
          aria-label={isSubmitting ? submittingLabel : submitLabel}
        >
          {isSubmitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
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
    <div className="flex items-center gap-2">
      <span className="text-[11px] text-muted-foreground/60">
        {sortedByLabel}
      </span>
      <button
        type="button"
        className={`text-[11px] font-medium transition-colors ${value === "newest" ? "text-foreground" : "text-muted-foreground/60 hover:text-foreground"}`}
        onClick={() => onValueChange("newest")}
      >
        {newestLabel}
      </button>
      <span className="text-[11px] text-muted-foreground/30">·</span>
      <button
        type="button"
        className={`text-[11px] font-medium transition-colors ${value === "oldest" ? "text-foreground" : "text-muted-foreground/60 hover:text-foreground"}`}
        onClick={() => onValueChange("oldest")}
      >
        {oldestLabel}
      </button>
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

interface CommentOverlayProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  isDesktop: boolean
  productName: string
  productImage: string | null
  commentsNode: React.ReactNode
  footer: React.ReactNode
  sortToolbar?: React.ReactNode
  dialogClassName?: string
  drawerClassName?: string
}

export function CommentOverlay({
  open,
  onOpenChange,
  isDesktop,
  productName,
  productImage,
  commentsNode,
  footer,
  sortToolbar,
  dialogClassName,
  drawerClassName,
}: CommentOverlayProps) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null)
  const scrollTopRef = React.useRef(0)

  React.useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollTopRef.current
      }
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  const imageNode = productImage ? (
    <div className="relative h-full w-full">
      <Image
        src={productImage}
        alt={productName}
        fill
        className="object-cover"
        sizes="(max-width: 768px) 100vw, 400px"
      />
    </div>
  ) : (
    <div className="flex h-full items-center justify-center bg-muted">
      <MessageCircle className="h-10 w-10 text-muted-foreground/30" />
    </div>
  )

  const desktopPanelHeader = (
    <div className="shrink-0 border-b border-border/40 px-4 py-2.5">
      <p className="truncate text-sm font-semibold text-foreground">
        {productName}
      </p>
      {sortToolbar}
    </div>
  )

  const mobilePanelHeader = sortToolbar ? (
    <div className="shrink-0 px-4 py-2">{sortToolbar}</div>
  ) : null

  const scrollArea = (
    <div
      ref={scrollRef}
      onScroll={(e) => {
        scrollTopRef.current = e.currentTarget.scrollTop
      }}
      className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-3"
    >
      {commentsNode}
    </div>
  )

  const footerArea = (
    <div
      className="shrink-0 border-t border-border/40 bg-background px-4 py-2.5"
      style={{
        paddingBottom: "calc(env(safe-area-inset-bottom) + 0.625rem)",
      }}
    >
      {footer}
    </div>
  )

  const mobileHeader = productImage ? (
    <div className="relative h-52 w-full shrink-0">
      <Image
        src={productImage}
        alt={productName}
        fill
        className="object-cover"
        sizes="100vw"
        priority
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-3">
        <p className="truncate text-sm font-semibold text-white/95">
          {productName}
        </p>
      </div>
    </div>
  ) : (
    <div className="flex h-20 w-full shrink-0 items-center bg-muted px-4">
      <MessageCircle className="h-5 w-5 text-muted-foreground/30 me-2" />
      <p className="truncate text-sm font-semibold text-foreground">
        {productName}
      </p>
    </div>
  )

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(
            "flex h-[80vh] max-h-[80vh] overflow-hidden p-0 sm:max-w-4xl",
            dialogClassName
          )}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{productName} - Comments</DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 w-full flex-1">
            <div className="h-full w-[360px] shrink-0">{imageNode}</div>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              {desktopPanelHeader}
              {scrollArea}
              {footerArea}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className={cn(
          "flex h-[92dvh] max-h-[92dvh] flex-col overflow-hidden",
          drawerClassName
        )}
      >
        <DrawerHeader className="sr-only">
          <DrawerTitle>{productName} - Comments</DrawerTitle>
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {mobileHeader}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {mobilePanelHeader}
            {scrollArea}
            {footerArea}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
