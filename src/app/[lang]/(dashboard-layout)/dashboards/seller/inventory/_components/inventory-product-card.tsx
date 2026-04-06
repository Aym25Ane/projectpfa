"use client"

import * as React from "react"
import Image from "next/image"
import { useSession } from "next-auth/react"
import {
  AlertTriangle,
  CheckCircle,
  Loader2,
  MessageCircle,
  Package,
  Sparkles,
  Star,
  ThumbsUp,
  Users,
  XCircle,
} from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { SellerInventoryProduct } from "../types"
import type {
  CommentEntry,
  CommentSortOrder,
  LikeViewer,
} from "./engagement/engagement-ui"

import { formatCurrency } from "@/lib/utils"

import { useMediaQuery } from "@/hooks/use-media-query"
import { useToast } from "@/hooks/use-toast"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  addProductComment,
  deleteProductComment,
  toggleProductLike,
} from "../[id]/_lib/actions"
import {
  fetchProductComments,
  fetchProductLikes,
} from "../_lib/engagement-actions"
import {
  COMMENT_LIMIT,
  DeleteCommentDialog,
  EngagementCommentComposer,
  EngagementCommentsList,
  EngagementLikesList,
  EngagementOverlayShell,
  EngagementSortToggle,
  mergeCommentEntries,
  mergeLikeViewers,
} from "./engagement/engagement-ui"

interface InventoryProductCardProps {
  product: SellerInventoryProduct
  onViewDetails?: (productId: number) => void
  dictionary: SellerDashboardDictionary["inventory"]["productCard"]
  locale: LocaleType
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
  addCommentSubmitting?: string
  likesSubtitle?: string
  commentsSubtitle?: string
  viewLikesCta?: string
  sortedBy?: string
  sortNewest?: string
  sortOldest?: string
  emptyLikesTitle?: string
  emptyLikesDescription?: string
  emptyCommentsTitle?: string
  emptyCommentsDescription?: string
  deleteCommentConfirmTitle?: string
  deleteCommentConfirmDescription?: string
  commentCharactersLabel?: string
  unknownAuthor?: string
  confirmAction?: string
  cancelAction?: string
  you?: string
}

function formatMetric(template: string, count: number) {
  return template.replace("{count}", count.toString())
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
      addCommentSubmitting:
        engagementDictionary?.addCommentSubmitting ?? "Posting...",
      likesSubtitle: engagementDictionary?.likesSubtitle ?? "Team reactions",
      commentsSubtitle:
        engagementDictionary?.commentsSubtitle ?? "Team conversation",
      viewLikesCta: engagementDictionary?.viewLikesCta ?? "View likes",
      sortedBy: engagementDictionary?.sortedBy ?? "Sorted by",
      sortNewest: engagementDictionary?.sortNewest ?? "Newest",
      sortOldest: engagementDictionary?.sortOldest ?? "Oldest",
      emptyLikesTitle: engagementDictionary?.emptyLikesTitle ?? "No likes yet",
      emptyLikesDescription:
        engagementDictionary?.emptyLikesDescription ??
        "Likes from your team will appear here.",
      emptyCommentsTitle:
        engagementDictionary?.emptyCommentsTitle ?? "No comments yet",
      emptyCommentsDescription:
        engagementDictionary?.emptyCommentsDescription ??
        "Start the conversation with a quick update.",
      deleteCommentConfirmTitle:
        engagementDictionary?.deleteCommentConfirmTitle ??
        "Delete this comment?",
      deleteCommentConfirmDescription:
        engagementDictionary?.deleteCommentConfirmDescription ??
        "This action cannot be undone.",
      commentCharactersLabel:
        engagementDictionary?.commentCharactersLabel ?? "{count} / 500",
      unknownAuthor: engagementDictionary?.unknownAuthor ?? "Seller",
      confirmAction: engagementDictionary?.confirmAction ?? "Delete",
      cancelAction: engagementDictionary?.cancelAction ?? "Cancel",
      you: engagementDictionary?.you ?? "You",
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
  const { data: session } = useSession()
  const isDesktop = useMediaQuery("(min-width: 768px)")
  const isClickable = typeof onViewDetails === "function"
  const [isLikePending, startLikeTransition] = React.useTransition()
  const [commentDraft, setCommentDraft] = React.useState("")
  const [isCommentPending, startCommentTransition] = React.useTransition()
  const [deletingCommentId, setDeletingCommentId] = React.useState<
    number | null
  >(null)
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
  const [commentsSortOrder, setCommentsSortOrder] =
    React.useState<CommentSortOrder>("newest")
  const [pendingDeleteComment, setPendingDeleteComment] =
    React.useState<CommentEntry | null>(null)
  const [likeBurst, setLikeBurst] = React.useState(false)

  const viewerId = session?.user?.id ?? ""
  const viewerName = session?.user?.name ?? engagementCopy.you
  const viewerAvatar =
    (session?.user && "image" in session.user
      ? (session.user as { image?: string | null }).image
      : null) ?? null

  React.useEffect(() => {
    if (!likeBurst) {
      return
    }

    const timeout = window.setTimeout(() => {
      setLikeBurst(false)
    }, 260)

    return () => window.clearTimeout(timeout)
  }, [likeBurst])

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
          cursor
            ? mergeLikeViewers(prev, result.users)
            : mergeLikeViewers([], result.users)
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

        setComments((prev) => mergeCommentEntries(prev, result.comments))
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
        const result = await addProductComment(
          {
            productId: product.id,
            content,
          },
          {
            revalidate: false,
          }
        )

        if (!result.success || !result.comment) {
          toast({
            variant: "destructive",
            description: engagementCopy.addCommentError,
          })
          return
        }

        setCommentDraft("")
        setComments((prev) => mergeCommentEntries(prev, [result.comment]))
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
    const previousLikes = likes
    const shouldUpdateLikesList = likesOpen || likes.length > 0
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
    setLikeBurst(true)

    if (shouldUpdateLikesList && viewerId) {
      if (optimisticLiked) {
        setLikes((prev) =>
          mergeLikeViewers(prev, [
            {
              id: viewerId,
              name: viewerName,
              avatar: viewerAvatar,
              createdAt: new Date(),
              isViewer: true,
            },
          ])
        )
      } else {
        setLikes((prev) => prev.filter((like) => like.id !== viewerId))
      }
    }

    startLikeTransition(async () => {
      const result = await toggleProductLike(product.id, {
        revalidate: false,
      })
      if (!result.success) {
        setEngagementState(previousState)
        if (shouldUpdateLikesList) {
          setLikes(previousLikes)
        }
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

      if (!shouldUpdateLikesList) {
        return
      }

      if (viewerId) {
        if (result.liked) {
          setLikes((prev) =>
            mergeLikeViewers(prev, [
              {
                id: viewerId,
                name: viewerName,
                avatar: viewerAvatar,
                createdAt: new Date(),
                isViewer: true,
              },
            ])
          )
        } else {
          setLikes((prev) => prev.filter((like) => like.id !== viewerId))
        }
      }
    })
  }, [
    engagementCopy.toggleLikeError,
    engagementState,
    isLikePending,
    likes,
    likesOpen,
    product.id,
    startLikeTransition,
    toast,
    viewerAvatar,
    viewerId,
    viewerName,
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

        setComments((prev) =>
          prev.filter((comment) => comment.id !== commentId)
        )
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

  const commentsForOverlay = React.useMemo(
    () =>
      comments.map((comment) =>
        comment.viewerCanDelete
          ? {
              ...comment,
              author: {
                ...comment.author,
                id: "viewer",
              },
            }
          : comment
      ),
    [comments]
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

          <div className="space-y-3 border-t border-border/70 pt-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                className={`h-11 justify-start gap-2 rounded-xl border-border/70 bg-background px-3 text-sm shadow-sm transition-all ${engagementState.viewerLiked ? "border-primary/40 bg-primary/5 text-primary" : "text-muted-foreground hover:text-foreground"}`}
                onClick={(event) => {
                  event.stopPropagation()
                  handleToggleLike()
                }}
                onKeyDown={stopPropagationOnKeyDown}
                aria-pressed={engagementState.viewerLiked}
                disabled={isLikePending}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors ${engagementState.viewerLiked ? "bg-primary/20" : "bg-muted"}`}
                >
                  <ThumbsUp
                    className={`h-3.5 w-3.5 transition-transform ${engagementState.viewerLiked ? "fill-current" : ""} ${likeBurst ? "scale-125" : "scale-100"}`}
                  />
                </span>
                <span className="font-semibold">{likeLabel}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                className="h-11 justify-start gap-2 rounded-xl border-border/70 bg-background px-3 text-sm text-muted-foreground shadow-sm hover:text-foreground"
                onClick={(event) => {
                  event.stopPropagation()
                  setCommentsOpen(true)
                }}
                onKeyDown={stopPropagationOnKeyDown}
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted">
                  <MessageCircle className="h-3.5 w-3.5" />
                </span>
                <span className="font-semibold">{commentLabel}</span>
              </Button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="link"
                className="h-auto px-0 text-xs text-muted-foreground"
                onClick={(event) => {
                  event.stopPropagation()
                  setLikesOpen(true)
                }}
                onKeyDown={stopPropagationOnKeyDown}
              >
                <Users className="me-1 h-3.5 w-3.5" />
                {engagementCopy.viewLikesCta}
              </Button>

              {engagementState.viewerLiked && engagementCopy.viewerLiked ? (
                <p className="text-xs text-primary/90">
                  {engagementCopy.viewerLiked}
                </p>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <EngagementOverlayShell
        open={likesOpen}
        onOpenChange={setLikesOpen}
        isDesktop={isDesktop}
        title={engagementCopy.likesTitle}
        subtitle={engagementCopy.likesSubtitle}
        countLabel={likeLabel}
        icon={<ThumbsUp className="h-3.5 w-3.5" />}
        footer={
          likesCursor ? (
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
          ) : null
        }
        dialogClassName="sm:max-w-xl"
      >
        <EngagementLikesList
          likes={likes}
          isLoading={likesLoading}
          totalCount={engagementState.likeCount}
          loadingLabel={engagementCopy.loadingLikesLabel}
          emptyTitle={engagementCopy.emptyLikesTitle}
          emptyDescription={engagementCopy.emptyLikesDescription}
          viewerLabel={engagementCopy.you}
        />
      </EngagementOverlayShell>

      <EngagementOverlayShell
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        isDesktop={isDesktop}
        title={engagementCopy.commentsTitle}
        subtitle={engagementCopy.commentsSubtitle}
        countLabel={commentLabel}
        icon={<MessageCircle className="h-3.5 w-3.5" />}
        toolbar={
          <EngagementSortToggle
            value={commentsSortOrder}
            onValueChange={setCommentsSortOrder}
            sortedByLabel={engagementCopy.sortedBy}
            newestLabel={engagementCopy.sortNewest}
            oldestLabel={engagementCopy.sortOldest}
          />
        }
        footer={
          <div className="space-y-3">
            {commentCursor ? (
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
            ) : null}

            <EngagementCommentComposer
              value={commentDraft}
              onChange={setCommentDraft}
              onSubmit={handleSubmitComment}
              isSubmitting={isCommentPending}
              placeholder={engagementCopy.addCommentPlaceholder}
              submitLabel={engagementCopy.addCommentCta}
              submittingLabel={engagementCopy.addCommentSubmitting}
              remainingLabel={engagementCopy.commentCharactersLabel}
              avatarName={engagementCopy.you}
              avatarImage={null}
              maxLength={COMMENT_LIMIT}
            />
          </div>
        }
        dialogClassName="sm:max-w-3xl"
      >
        <EngagementCommentsList
          comments={commentsForOverlay}
          sortOrder={commentsSortOrder}
          totalCount={engagementState.commentCount}
          viewerId="viewer"
          youLabel={engagementCopy.you}
          unknownLabel={engagementCopy.unknownAuthor}
          isLoading={commentsLoading}
          loadingLabel={engagementCopy.loadingCommentsLabel}
          emptyTitle={engagementCopy.emptyCommentsTitle}
          emptyDescription={engagementCopy.emptyCommentsDescription}
          deleteLabel={engagementCopy.deleteCommentLabel}
          deletingId={deletingCommentId}
          onDeleteRequest={(comment) => {
            setPendingDeleteComment(comment)
          }}
        />
      </EngagementOverlayShell>

      <DeleteCommentDialog
        open={Boolean(pendingDeleteComment)}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDeleteComment(null)
          }
        }}
        title={engagementCopy.deleteCommentConfirmTitle}
        description={engagementCopy.deleteCommentConfirmDescription}
        cancelLabel={engagementCopy.cancelAction}
        confirmLabel={engagementCopy.confirmAction}
        isPending={isDeletePending}
        onConfirm={() => {
          if (!pendingDeleteComment) {
            return
          }

          const commentId = pendingDeleteComment.id
          setPendingDeleteComment(null)
          handleDeleteComment(commentId)
        }}
      />
    </>
  )
}
