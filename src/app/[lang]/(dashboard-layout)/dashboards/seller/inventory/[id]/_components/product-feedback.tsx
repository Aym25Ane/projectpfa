"use client"

import * as React from "react"
import { useSession } from "next-auth/react"
import { Loader2, MessageCircle, ThumbsUp, Trash2 } from "lucide-react"

import type { SellerDashboardDictionary } from "@/types"
import type { CommentEntry } from "../../_components/engagement/engagement-ui"
import type { ProductFeedbackSummary } from "../types"

import { cn, formatDistance } from "@/lib/utils"

import { useToast } from "@/hooks/use-toast"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  COMMENT_LIMIT,
  getInitials,
  mergeCommentEntries,
} from "../../_components/engagement/engagement-ui"
import {
  addProductComment,
  deleteProductComment,
  toggleProductLike,
} from "../_lib/actions"

interface ProductFeedbackProps {
  productId: number
  dictionary: SellerDashboardDictionary["inventory"]["productDetail"]["feedback"]
  initialState: ProductFeedbackSummary
}

const INLINE_COMMENT_LIMIT = 4

function formatCount(singular: string, plural: string, count: number) {
  return (count === 1 ? singular : plural).replace("{count}", count.toString())
}

export function ProductFeedback({
  productId,
  dictionary,
  initialState,
}: ProductFeedbackProps) {
  const { toast } = useToast()
  const { data: session } = useSession()

  const [state, setState] = React.useState<ProductFeedbackSummary>(initialState)
  const [commentValue, setCommentValue] = React.useState("")
  const [isLikePending, startLikeTransition] = React.useTransition()
  const [isCommentPending, startCommentTransition] = React.useTransition()
  const [isDeletePending, startDeleteTransition] = React.useTransition()
  const [deletingId, setDeletingId] = React.useState<number | null>(null)
  const [likeBurst, setLikeBurst] = React.useState(false)
  const [showAll, setShowAll] = React.useState(false)

  const viewerId = session?.user?.id ?? ""
  const viewerName = session?.user?.name ?? dictionary.comment?.you ?? "You"
  const viewerAvatar =
    (session?.user && "image" in session.user
      ? (session.user as { image?: string | null }).image
      : null) ?? null

  const likeLabel = formatCount(
    dictionary.likes?.countSingular ?? "{count} like",
    dictionary.likes?.countPlural ?? "{count} likes",
    state.likeCount
  )
  const commentLabel = formatCount(
    dictionary.comments?.countSingular ?? "{count} comment",
    dictionary.comments?.countPlural ?? "{count} comments",
    state.commentCount
  )

  const displayComments = React.useMemo(() => {
    if (showAll) return state.comments
    return state.comments.slice(0, INLINE_COMMENT_LIMIT)
  }, [showAll, state.comments])

  const hasMore = state.commentCount > displayComments.length

  React.useEffect(() => {
    if (!likeBurst) return
    const timeout = window.setTimeout(() => setLikeBurst(false), 260)
    return () => window.clearTimeout(timeout)
  }, [likeBurst])

  const handleToggleLike = React.useCallback(() => {
    if (isLikePending) return

    const previousState = state
    const liked = !previousState.likedByViewer
    const optimisticCount = Math.max(
      0,
      previousState.likeCount + (liked ? 1 : -1)
    )

    setState((prev) => ({
      ...prev,
      likedByViewer: liked,
      likeCount: optimisticCount,
    }))
    setLikeBurst(true)

    startLikeTransition(async () => {
      const result = await toggleProductLike(productId, { revalidate: false })
      if (!result.success) {
        setState(previousState)
        toast({
          variant: "destructive",
          description: dictionary.toasts?.likeError ?? "Error",
        })
        return
      }
      setState((prev) => ({
        ...prev,
        likeCount: result.likeCount,
        likedByViewer: result.liked,
      }))
    })
  }, [
    dictionary.toasts,
    isLikePending,
    productId,
    state,
    startLikeTransition,
    toast,
  ])

  const handleSubmitComment = React.useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (isCommentPending || !commentValue.trim()) return

      const content = commentValue.trim()
      startCommentTransition(async () => {
        const result = await addProductComment(
          { productId, content },
          { revalidate: false }
        )
        if (!result.success || !result.comment) {
          toast({
            variant: "destructive",
            description: dictionary.toasts?.commentError ?? "Error",
          })
          return
        }
        setState((prev) => ({
          ...prev,
          commentCount: result.commentCount,
          comments: mergeCommentEntries(prev.comments, [result.comment]).slice(
            0,
            20
          ),
        }))
        setCommentValue("")
      })
    },
    [
      commentValue,
      dictionary.toasts,
      isCommentPending,
      productId,
      startCommentTransition,
      toast,
    ]
  )

  const handleDeleteComment = React.useCallback(
    (commentId: number) => {
      if (isDeletePending) return
      setDeletingId(commentId)
      startDeleteTransition(async () => {
        const result = await deleteProductComment(
          { productId, commentId },
          { revalidate: false }
        )
        if (!result.success) {
          toast({
            variant: "destructive",
            description: dictionary.toasts?.deleteError ?? "Error",
          })
          setDeletingId(null)
          return
        }
        setState((prev) => ({
          ...prev,
          commentCount: result.commentCount,
          comments: prev.comments.filter((c) => c.id !== commentId),
        }))
        setDeletingId(null)
      })
    },
    [
      dictionary.toasts,
      isDeletePending,
      productId,
      startDeleteTransition,
      toast,
    ]
  )

  return (
    <div className="rounded-xl border border-border/60 bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border/40 px-5 py-4">
        <h3 className="text-sm font-semibold text-foreground">
          {dictionary.title ?? "Feedback"}
        </h3>

        <div className="flex items-center gap-3">
          {state.likeCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ThumbsUp className="h-3.5 w-3.5" />
              {likeLabel}
            </span>
          )}
          {state.commentCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <MessageCircle className="h-3.5 w-3.5" />
              {commentLabel}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={isLikePending}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-all duration-200",
              state.likedByViewer
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-pressed={state.likedByViewer}
          >
            <ThumbsUp
              className={cn(
                "h-[18px] w-[18px] transition-all duration-300",
                state.likedByViewer && "fill-primary stroke-primary scale-110",
                likeBurst && "scale-125"
              )}
            />
            <span
              className={cn(
                "font-medium tabular-nums",
                state.likedByViewer && "font-semibold"
              )}
            >
              {state.likedByViewer
                ? (dictionary.likes?.unlike ?? "Liked")
                : (dictionary.likes?.like ?? "Like")}
            </span>
          </button>
        </div>

        <form
          onSubmit={handleSubmitComment}
          className="flex items-center gap-2"
        >
          <Avatar className="h-8 w-8 flex-none">
            {viewerAvatar ? (
              <AvatarImage src={viewerAvatar} alt={viewerName} />
            ) : (
              <AvatarFallback className="text-xs">
                {getInitials(viewerName)}
              </AvatarFallback>
            )}
          </Avatar>
          <div className="relative min-w-0 flex-1">
            <input
              type="text"
              placeholder={
                dictionary.commentForm?.placeholder ?? "Write a comment..."
              }
              value={commentValue}
              onChange={(e) => {
                if (e.target.value.length <= COMMENT_LIMIT) {
                  setCommentValue(e.target.value)
                }
              }}
              maxLength={COMMENT_LIMIT}
              className="h-9 w-full rounded-full border border-border/60 bg-muted/50 px-4 pr-10 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/30 dark:bg-muted/30"
              disabled={isCommentPending}
            />
            <button
              type="submit"
              disabled={isCommentPending || commentValue.trim().length === 0}
              className="absolute end-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary disabled:opacity-40"
            >
              {isCommentPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MessageCircle className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </form>

        {displayComments.length > 0 ? (
          <div className="space-y-3">
            {displayComments.map((comment) => {
              const isViewer = comment.author.id === viewerId
              const displayName = isViewer
                ? (dictionary.comment?.you ?? "You")
                : comment.author.name ||
                  (dictionary.comment?.unknown ?? "Seller")

              return (
                <div key={comment.id} className="group flex gap-2.5">
                  <Avatar className="h-7 w-7 flex-none">
                    {comment.author.avatar ? (
                      <AvatarImage
                        src={comment.author.avatar}
                        alt={displayName}
                      />
                    ) : (
                      <AvatarFallback className="text-[10px]">
                        {getInitials(displayName)}
                      </AvatarFallback>
                    )}
                  </Avatar>

                  <div className="min-w-0 flex-1">
                    <div className="relative rounded-2xl bg-muted/60 px-3 py-2 dark:bg-muted/40">
                      <p className="text-[13px] font-semibold leading-tight text-foreground">
                        {displayName}
                      </p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-foreground/80 whitespace-pre-wrap break-words">
                        {comment.content}
                      </p>

                      {comment.viewerCanDelete && (
                        <button
                          type="button"
                          className="absolute end-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground/50 transition-colors hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => handleDeleteComment(comment.id)}
                          disabled={deletingId === comment.id}
                          aria-label="Delete"
                        >
                          {deletingId === comment.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Trash2 className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                    <span className="mt-0.5 inline-block px-1 text-[11px] text-muted-foreground/60">
                      {formatDistance(new Date(comment.createdAt))}
                    </span>
                  </div>
                </div>
              )
            })}

            {hasMore && (
              <button
                type="button"
                className="w-full py-2 text-center text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setShowAll(true)}
              >
                View all {state.commentCount} comments
              </button>
            )}
          </div>
        ) : (
          <div className="py-4 text-center">
            <MessageCircle className="mx-auto mb-1.5 h-6 w-6 text-muted-foreground/30" />
            <p className="text-xs text-muted-foreground/60">
              {dictionary.emptyCommentsDescription ??
                "No comments yet. Be the first!"}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
