"use client"

import * as React from "react"
import Image from "next/image"
import {
  AlertTriangle,
  CheckCircle,
  Loader2,
  MessageCircle,
  Package,
  Send,
  Sparkles,
  Star,
  Trash2,
  ThumbsUp,
  Users,
  XCircle,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { SellerInventoryProduct } from "../types"

import { formatCurrency, formatDistance } from "@/lib/utils"

import { useMediaQuery } from "@/hooks/use-media-query"
import { useToast } from "@/hooks/use-toast"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  addProductComment,
  deleteProductComment,
  toggleProductLike,
} from "../[id]/_lib/actions"
import {
  fetchProductComments,
  fetchProductLikes,
} from "../_lib/engagement-actions"

interface InventoryProductCardProps {
  product: SellerInventoryProduct
  onViewDetails?: (productId: number) => void
  dictionary: SellerDashboardDictionary["inventory"]["productCard"]
  locale: LocaleType
}

interface LikeViewer {
  id: string
  name: string
  avatar: string | null
  createdAt: Date
  isViewer: boolean
}

interface CommentEntry {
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

type ExtendedEngagementDictionary = NonNullable<
  SellerDashboardDictionary["inventory"]["productCard"]["engagement"]
> & {
  loadingLikesLabel?: string
  loadingCommentsLabel?: string
  addCommentPlaceholder?: string
  addCommentCta?: string
  addCommentSuccess?: string
  addCommentError?: string
  deleteCommentLabel?: string
  deleteCommentError?: string
}

function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  )
}

function formatMetric(template: string, count: number) {
  return template.replace("{count}", count.toString())
}

function mergeLikes(existing: LikeViewer[], incoming: LikeViewer[]) {
  const map = new Map<string, LikeViewer>()
  for (const entry of [...incoming, ...existing]) {
    map.set(entry.id, entry)
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

function mergeComments(existing: CommentEntry[], incoming: CommentEntry[]) {
  const map = new Map<number, CommentEntry>()
  for (const comment of [...incoming, ...existing]) {
    map.set(comment.id, comment)
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

export function InventoryProductCard({
  product,
  onViewDetails,
  dictionary,
  locale,
}: InventoryProductCardProps) {
  const totalQuantity = product.totalQuantity ?? 0
  const availableQuantity = product.availableQuantity ?? 0
  const reservedQuantity = product.reservedQuantity ?? 0
  const stockPercentage =
    totalQuantity > 0
      ? Math.round((availableQuantity / totalQuantity) * 100)
      : 0

  const engagementDictionary = dictionary.engagement as
    | ExtendedEngagementDictionary
    | undefined

  const engagementCopy = React.useMemo(
    () => ({
      likesLabel: engagementDictionary?.likesLabel ?? "{count} likes",
      commentsLabel: engagementDictionary?.commentsLabel ?? "{count} comments",
      viewerLiked: engagementDictionary?.viewerLiked ?? "",
      likesTitle: engagementDictionary?.likesTitle ?? "Recent likes",
      commentsTitle: engagementDictionary?.commentsTitle ?? "Recent comments",
      emptyLikes: engagementDictionary?.emptyLikes ?? "No likes yet.",
      emptyComments: engagementDictionary?.emptyComments ?? "No comments yet.",
      loadMore: engagementDictionary?.loadMore ?? "Load more",
      loadLikesError:
        engagementDictionary?.loadLikesError ??
        "Unable to load likes at the moment.",
      loadCommentsError:
        engagementDictionary?.loadCommentsError ??
        "Unable to load comments at the moment.",
      loadingLikesLabel:
        engagementDictionary?.loadingLikesLabel ?? "Loading likes...",
      loadingCommentsLabel:
        engagementDictionary?.loadingCommentsLabel ?? "Loading comments...",
      addCommentPlaceholder:
        engagementDictionary?.addCommentPlaceholder ??
        "Share an update with your team...",
      addCommentCta: engagementDictionary?.addCommentCta ?? "Post comment",
      addCommentSuccess:
        engagementDictionary?.addCommentSuccess ??
        "Comment posted successfully.",
      addCommentError:
        engagementDictionary?.addCommentError ??
        "Unable to post your comment right now.",
      deleteCommentLabel:
        engagementDictionary?.deleteCommentLabel ?? "Delete comment",
      deleteCommentError:
        engagementDictionary?.deleteCommentError ??
        "Unable to delete the comment right now.",
      toggleLikeError: "Unable to update your like. Please try again.",
    }),
    [engagementDictionary]
  )

  const priceLabels = {
    yourPrice: dictionary.priceLabels?.yourPrice ?? dictionary.unitPrice ?? "",
    basePrice: dictionary.priceLabels?.basePrice ?? dictionary.unitPrice ?? "",
    oldPrice: dictionary.priceLabels?.oldPrice ?? "",
  }

  const ratingStars = Math.max(0, Math.min(5, product.ratingStars ?? 0))
  const hasRating = ratingStars > 0
  const ratingLabel = hasRating
    ? (dictionary.rating?.label ?? "").replace(
        "{rating}",
        ratingStars.toString()
      )
    : (dictionary.rating?.noRating ?? "")

  const hasSpecialPrice =
    product.specialSellerPrice !== null &&
    product.specialSellerPrice !== undefined
  const specialPriceBadge = dictionary.specialPriceBadge ?? ""
  const finalPrice = product.sellingPrice
  const basePrice = product.baseSellingPrice ?? product.sellingPrice
  const oldPrice = product.oldPrice ?? null
  const showBaseComparison = hasSpecialPrice && basePrice !== finalPrice
  const showOldPrice = oldPrice !== null && oldPrice !== finalPrice
  const viewDetailsLabel = dictionary.viewDetails ?? ""

  const variantText =
    product.variantCount === 1
      ? dictionary.variantsCount.singular.replace(
          "{count}",
          product.variantCount.toString()
        )
      : dictionary.variantsCount.plural.replace(
          "{count}",
          product.variantCount.toString()
        )

  const computeStockStatus = () => {
    if (totalQuantity === 0 || availableQuantity === 0) {
      return {
        label: dictionary.stockStatus.outOfStock,
        icon: XCircle,
        badgeClass: "bg-rose-500/90 text-rose-50",
      }
    }

    if (stockPercentage <= 20) {
      return {
        label: dictionary.stockStatus.criticalStock,
        icon: AlertTriangle,
        badgeClass: "bg-amber-500/90 text-amber-50",
      }
    }

    if (stockPercentage <= 50) {
      return {
        label: dictionary.stockStatus.lowStock,
        icon: AlertTriangle,
        badgeClass: "bg-yellow-400/85 text-yellow-950",
      }
    }

    return {
      label: dictionary.stockStatus.inStock,
      icon: CheckCircle,
      badgeClass: "bg-emerald-500/85 text-emerald-50",
    }
  }

  const stockStatus = computeStockStatus()
  const StockStatusIcon = stockStatus.icon

  const [engagementState, setEngagementState] = React.useState(() => ({
    likeCount: product.engagement.likeCount,
    commentCount: product.engagement.commentCount,
    viewerLiked: product.engagement.viewerLiked,
  }))

  React.useEffect(() => {
    setEngagementState((prev) => {
      if (
        prev.likeCount === product.engagement.likeCount &&
        prev.commentCount === product.engagement.commentCount &&
        prev.viewerLiked === product.engagement.viewerLiked
      ) {
        return prev
      }

      return {
        likeCount: product.engagement.likeCount,
        commentCount: product.engagement.commentCount,
        viewerLiked: product.engagement.viewerLiked,
      }
    })
  }, [
    product.engagement.commentCount,
    product.engagement.likeCount,
    product.engagement.viewerLiked,
  ])

  const likeLabel = formatMetric(
    engagementCopy.likesLabel,
    engagementState.likeCount
  )
  const commentLabel = formatMetric(
    engagementCopy.commentsLabel,
    engagementState.commentCount
  )

  const { toast } = useToast()
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const isClickable = typeof onViewDetails === "function"
  const [isLikePending, startLikeTransition] = React.useTransition()
  const [commentDraft, setCommentDraft] = React.useState("")
  const [isCommentPending, startCommentTransition] = React.useTransition()
  const [deletingCommentId, setDeletingCommentId] = React.useState<number | null>(null)
  const [isDeletePending, startDeleteTransition] = React.useTransition()

  const handleCardClick = React.useCallback(() => {
    if (onViewDetails) {
      onViewDetails(product.id)
    }
  }, [onViewDetails, product.id])

  const handleCardKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!isClickable) return
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault()
        onViewDetails?.(product.id)
      }
    },
    [isClickable, onViewDetails, product.id]
  )

  const stopPropagationOnKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "Enter" || event.key === " ") {
        event.stopPropagation()
      }
    },
    []
  )

  const [likesOpen, setLikesOpen] = React.useState(false)
  const [likesLoading, setLikesLoading] = React.useState(false)
  const [likes, setLikes] = React.useState<LikeViewer[]>([])
  const [likesCursor, setLikesCursor] = React.useState<number | null>(null)

  const [commentsOpen, setCommentsOpen] = React.useState(false)
  const [commentsLoading, setCommentsLoading] = React.useState(false)
  const [comments, setComments] = React.useState<CommentEntry[]>([])
  const [commentCursor, setCommentCursor] = React.useState<number | null>(null)

  const loadLikes = React.useCallback(
    async (cursor?: number) => {
      setLikesLoading(true)
      try {
        const result = await fetchProductLikes({
          productId: product.id,
          cursor,
        })

        if (!result.success) {
          toast({
            variant: "destructive",
            description: engagementCopy.loadLikesError,
          })
          return
        }

        setLikes((prev) =>
          cursor ? mergeLikes(prev, result.users) : mergeLikes([], result.users)
        )
        setLikesCursor(result.nextCursor ?? null)
      } catch (error) {
        console.error("fetchProductLikes failed", error)
        toast({
          variant: "destructive",
          description: engagementCopy.loadLikesError,
        })
      } finally {
        setLikesLoading(false)
      }
    },
    [engagementCopy.loadLikesError, product.id, toast]
  )

  const loadComments = React.useCallback(
    async (cursor?: number) => {
      setCommentsLoading(true)
      try {
        const result = await fetchProductComments({
          productId: product.id,
          cursor,
        })

        if (!result.success) {
          toast({
            variant: "destructive",
            description: engagementCopy.loadCommentsError,
          })
          return
        }

        setComments((prev) => mergeComments(prev, result.comments))
        setCommentCursor(result.nextCursor ?? null)
      } catch (error) {
        console.error("fetchProductComments failed", error)
        toast({
          variant: "destructive",
          description: engagementCopy.loadCommentsError,
        })
      } finally {
        setCommentsLoading(false)
      }
    },
    [engagementCopy.loadCommentsError, product.id, toast]
  )

  const handleSubmitComment = React.useCallback(
    (event?: React.FormEvent<HTMLFormElement>) => {
      event?.preventDefault()

      if (isCommentPending) {
        return
      }

      const content = commentDraft.trim()
      if (!content) {
        return
      }

      startCommentTransition(async () => {
        const result = await addProductComment({
          productId: product.id,
          content,
        }, {
          revalidate: false,
        })

        if (!result.success || !result.comment) {
          toast({
            variant: "destructive",
            description: engagementCopy.addCommentError,
          })
          return
        }

        setCommentDraft("")
        setComments((prev) => mergeComments(prev, [result.comment]))
        setEngagementState((prev) => ({
          ...prev,
          commentCount: result.commentCount,
        }))

        if (engagementCopy.addCommentSuccess) {
          toast({
            description: engagementCopy.addCommentSuccess,
          })
        }
      })
    },
    [
      commentDraft,
      engagementCopy.addCommentError,
      engagementCopy.addCommentSuccess,
      isCommentPending,
      product.id,
      startCommentTransition,
      toast,
    ]
  )

  React.useEffect(() => {
    if (likesOpen && likes.length === 0 && !likesLoading) {
      loadLikes()
    }
  }, [likes.length, likesLoading, likesOpen, loadLikes])

  React.useEffect(() => {
    if (commentsOpen && comments.length === 0 && !commentsLoading) {
      loadComments()
    }
  }, [comments.length, commentsLoading, commentsOpen, loadComments])

  const handleToggleLike = React.useCallback(() => {
    if (isLikePending) {
      return
    }

    const previousState = engagementState
    const optimisticLiked = !previousState.viewerLiked
    const optimisticState = {
      ...previousState,
      viewerLiked: optimisticLiked,
      likeCount: Math.max(
        0,
        previousState.likeCount + (optimisticLiked ? 1 : -1)
      ),
    }

    setEngagementState(optimisticState)

    startLikeTransition(async () => {
      const result = await toggleProductLike(product.id, {
        revalidate: false,
      })
      if (!result.success) {
        setEngagementState(previousState)
        toast({
          variant: "destructive",
          description: engagementCopy.toggleLikeError,
        })
        return
      }

      setEngagementState((current) => ({
        ...current,
        viewerLiked: result.liked,
        likeCount: result.likeCount,
      }))

      if (likesOpen) {
        loadLikes()
      }
    })
  }, [
    engagementCopy.toggleLikeError,
    engagementState,
    isLikePending,
    likesOpen,
    loadLikes,
    product.id,
    startLikeTransition,
    toast,
  ])

  const handleDeleteComment = React.useCallback(
    (commentId: number) => {
      if (isDeletePending) {
        return
      }

      setDeletingCommentId(commentId)
      startDeleteTransition(async () => {
        const result = await deleteProductComment(
          { productId: product.id, commentId },
          { revalidate: false }
        )

        if (!result.success) {
          setDeletingCommentId(null)
          toast({
            variant: "destructive",
            description: engagementCopy.deleteCommentError,
          })
          return
        }

        setComments((prev) => prev.filter((comment) => comment.id !== commentId))
        setEngagementState((prev) => ({
          ...prev,
          commentCount: result.commentCount,
        }))

        setDeletingCommentId(null)
      })
    },
    [
      engagementCopy.deleteCommentError,
      isDeletePending,
      product.id,
      startDeleteTransition,
      toast,
    ]
  )

  const likesContent = (
    <div className="flex h-full flex-col gap-4">
      <div className="flex-1 overflow-y-auto pr-1">
        {likesLoading && likes.length === 0 ? (
          <div
            className="space-y-3"
            aria-label={engagementCopy.loadingLikesLabel}
          >
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`likes-skeleton-${index}`}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2"
              >
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : likes.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
            <Users className="h-6 w-6" />
            <p>{engagementCopy.emptyLikes}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {likes.map((entry) => (
              <div
                key={`${entry.id}-${entry.createdAt.toString()}`}
                className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2"
              >
                <Avatar className="h-9 w-9">
                  {entry.avatar ? (
                    <AvatarImage src={entry.avatar} alt={entry.name} />
                  ) : (
                    <AvatarFallback>{getInitials(entry.name)}</AvatarFallback>
                  )}
                </Avatar>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{entry.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDistance(new Date(entry.createdAt))}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {likesCursor && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => loadLikes(likesCursor)}
          disabled={likesLoading}
        >
          {likesLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            engagementCopy.loadMore
          )}
        </Button>
      )}
    </div>
  )

  const commentsContent = (
    <div className="flex h-full flex-col gap-4">
      <div className="flex-1 overflow-y-auto pr-1">
        {commentsLoading && comments.length === 0 ? (
          <div
            className="space-y-3"
            aria-label={engagementCopy.loadingCommentsLabel}
          >
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={`comments-skeleton-${index}`}
                className="flex gap-3 rounded-xl border border-border/60 bg-muted/30 p-3"
              >
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
            <MessageCircle className="h-6 w-6" />
            <p>{engagementCopy.emptyComments}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {comments.map((comment) => (
              <div
                key={comment.id}
                className="flex gap-3 rounded-xl border border-border/60 bg-muted/30 p-3"
              >
                <Avatar className="h-9 w-9 flex-none">
                  {comment.author.avatar ? (
                    <AvatarImage
                      src={comment.author.avatar}
                      alt={comment.author.name}
                    />
                  ) : (
                    <AvatarFallback>
                      {getInitials(comment.author.name)}
                    </AvatarFallback>
                  )}
                </Avatar>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">
                        {comment.author.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistance(new Date(comment.createdAt))}
                      </p>
                    </div>
                    {comment.viewerCanDelete && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={(event) => {
                          event.stopPropagation()
                          handleDeleteComment(comment.id)
                        }}
                        disabled={
                          isDeletePending && deletingCommentId === comment.id
                        }
                        aria-label={engagementCopy.deleteCommentLabel}
                        title={engagementCopy.deleteCommentLabel}
                      >
                        {isDeletePending && deletingCommentId === comment.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {comment.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {commentCursor && (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => loadComments(commentCursor)}
          disabled={commentsLoading}
        >
          {commentsLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            engagementCopy.loadMore
          )}
        </Button>
      )}

      <form
        onSubmit={(event) => handleSubmitComment(event)}
        className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4"
      >
        <Textarea
          placeholder={engagementCopy.addCommentPlaceholder}
          value={commentDraft}
          onChange={(event) => setCommentDraft(event.target.value)}
          maxLength={500}
          rows={3}
          className="resize-none"
          aria-label={engagementCopy.addCommentPlaceholder}
        />
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>{Math.max(0, 500 - commentDraft.length)} / 500</span>
          <Button
            type="submit"
            size="sm"
            disabled={isCommentPending || commentDraft.trim().length === 0}
            className="inline-flex items-center gap-2"
          >
            {isCommentPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>{engagementCopy.addCommentCta}</span>
          </Button>
        </div>
      </form>
    </div>
  )

  return (
    <>
      <Card
        className={`group relative flex h-full flex-col overflow-hidden border border-border/60 bg-card/90 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${isClickable ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2" : ""}`}
        onClick={isClickable ? handleCardClick : undefined}
        onKeyDown={isClickable ? handleCardKeyDown : undefined}
        tabIndex={isClickable ? 0 : undefined}
        role={isClickable ? "button" : undefined}
        aria-label={
          isClickable ? (viewDetailsLabel ?? product.name) : undefined
        }
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.name}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              sizes="(max-width: 768px) 100vw, 400px"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Package className="h-12 w-12" />
            </div>
          )}

          <div
            className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/65"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-4 py-3 text-[11px] font-semibold text-white/90">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-3 py-1 backdrop-blur">
              <StockStatusIcon className="h-3.5 w-3.5" />
              {stockStatus.label}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-3 py-1 backdrop-blur">
              <Package className="h-3.5 w-3.5" />
              {availableQuantity.toLocaleString(locale)} /{" "}
              {totalQuantity.toLocaleString(locale)}
            </span>
          </div>

          {(hasRating || ratingLabel) && (
            <span className="absolute left-4 bottom-4 inline-flex items-center gap-1 rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur">
              <Star className="h-3.5 w-3.5 fill-current" />
              {hasRating ? `${ratingStars}/5` : ratingLabel}
            </span>
          )}

          {hasSpecialPrice && (
            <span className="absolute right-4 bottom-4 inline-flex items-center gap-1 rounded-full bg-primary/90 px-3 py-1 text-xs font-semibold text-primary-foreground shadow-lg">
              <Sparkles className="h-3.5 w-3.5" />
              {specialPriceBadge}
            </span>
          )}
        </div>

        <CardContent className="flex flex-1 flex-col justify-between gap-5 bg-gradient-to-b from-background/95 via-background to-background p-5">
          <div className="space-y-4">
            <div className="space-y-2">
              <h3
                className="text-lg font-semibold leading-tight text-foreground line-clamp-2"
                title={product.name}
              >
                {product.name}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase text-muted-foreground/80">
                <Badge
                  variant="outline"
                  className="border-border/70 bg-muted/40 font-mono"
                >
                  #{product.code}
                </Badge>
                <Badge
                  variant="secondary"
                  className="bg-secondary/60 text-secondary-foreground"
                >
                  {product.categoryName}
                </Badge>
                <Badge
                  variant="outline"
                  className="border-dashed border-border/70 bg-muted/40"
                >
                  {variantText}
                </Badge>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {hasSpecialPrice
                    ? priceLabels.yourPrice
                    : priceLabels.basePrice}
                </span>
                <span className="text-2xl font-semibold text-foreground">
                  {formatCurrency(finalPrice, locale)}
                </span>
                {showBaseComparison && (
                  <span
                    className="text-sm text-muted-foreground line-through"
                    aria-label={priceLabels.basePrice}
                  >
                    {formatCurrency(basePrice, locale)}
                  </span>
                )}
                {showOldPrice && (
                  <span
                    className="text-sm text-muted-foreground line-through"
                    aria-label={priceLabels.oldPrice}
                  >
                    {formatCurrency(oldPrice, locale)}
                  </span>
                )}
              </div>

              {reservedQuantity > 0 && dictionary.unitsReserved && (
                <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {dictionary.unitsReserved.replace(
                    "{count}",
                    reservedQuantity.toLocaleString(locale)
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border/70 pt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={`flex items-center gap-2 px-0 text-sm font-medium transition-colors ${engagementState.viewerLiked ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                onClick={(event) => {
                  event.stopPropagation()
                  handleToggleLike()
                }}
                onKeyDown={stopPropagationOnKeyDown}
                aria-pressed={engagementState.viewerLiked}
                disabled={isLikePending}
              >
                <ThumbsUp
                  className={`h-4 w-4 ${engagementState.viewerLiked ? "fill-current" : ""}`}
                />
                <span>{likeLabel}</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="flex items-center gap-2 px-0 text-sm font-medium text-muted-foreground hover:text-foreground"
                onClick={(event) => {
                  event.stopPropagation()
                  setCommentsOpen(true)
                }}
                onKeyDown={stopPropagationOnKeyDown}
              >
                <MessageCircle className="h-4 w-4" />
                <span>{commentLabel}</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={(event) => {
                  event.stopPropagation()
                  setLikesOpen(true)
                }}
                onKeyDown={stopPropagationOnKeyDown}
                aria-label={engagementCopy.likesTitle}
              >
                <Users className="h-4 w-4" />
              </Button>
          </div>
        </CardContent>
      </Card>

      {isDesktop ? (
        <>
          <Dialog open={likesOpen} onOpenChange={setLikesOpen}>
            <DialogContent className="max-w-md overflow-hidden p-0">
              <div className="flex max-h-[80vh] flex-col">
                <DialogHeader className="border-b px-6 py-4">
                  <DialogTitle>{engagementCopy.likesTitle}</DialogTitle>
                </DialogHeader>
                <div className="flex-1 overflow-y-auto px-6 py-4">
                  {likesContent}
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={commentsOpen} onOpenChange={setCommentsOpen}>
            <DialogContent className="max-w-xl overflow-hidden p-0">
              <div className="flex max-h-[80vh] flex-col">
                <DialogHeader className="border-b px-6 py-4">
                  <DialogTitle>{engagementCopy.commentsTitle}</DialogTitle>
                </DialogHeader>
                <div className="flex-1 overflow-y-auto px-6 py-4">
                  {commentsContent}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      ) : (
        <>
          <Drawer open={likesOpen} onOpenChange={setLikesOpen}>
            <DrawerContent className="flex max-h-[85vh] flex-col overflow-hidden">
              <DrawerHeader className="border-b px-6 py-4">
                <DrawerTitle>{engagementCopy.likesTitle}</DrawerTitle>
              </DrawerHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {likesContent}
              </div>
            </DrawerContent>
          </Drawer>

          <Drawer open={commentsOpen} onOpenChange={setCommentsOpen}>
            <DrawerContent className="flex max-h-[85vh] flex-col overflow-hidden">
              <DrawerHeader className="border-b px-6 py-4">
                <DrawerTitle>{engagementCopy.commentsTitle}</DrawerTitle>
              </DrawerHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {commentsContent}
              </div>
            </DrawerContent>
          </Drawer>
        </>
      )}
    </>
  )
}
