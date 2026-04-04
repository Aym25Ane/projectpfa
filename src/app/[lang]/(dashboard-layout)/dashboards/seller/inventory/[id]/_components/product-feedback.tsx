"use client"

import * as React from "react"
import { useSession } from "next-auth/react"
import { Loader2, MessageCircle, ThumbsUp, Users } from "lucide-react"

import type { SellerDashboardDictionary } from "@/types"
import type {
  CommentEntry,
  CommentSortOrder,
  LikeViewer,
} from "../../_components/engagement/engagement-ui"
import type { ProductFeedbackSummary } from "../types"

import { cn } from "@/lib/utils"

import { useMediaQuery } from "@/hooks/use-media-query"
import { useToast } from "@/hooks/use-toast"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  COMMENT_LIMIT,
  DeleteCommentDialog,
  EngagementCommentComposer,
  EngagementCommentsList,
  EngagementLikesList,
  EngagementOverlayShell,
  EngagementSortToggle,
  getInitials,
  mergeCommentEntries,
  mergeLikeViewers,
} from "../../_components/engagement/engagement-ui"
import {
  fetchProductComments,
  fetchProductLikes,
} from "../../_lib/engagement-actions"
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

interface FeedbackDictionaryCopy {
  title: string
  subtitle: string
  empty: string
  likes: {
    like: string
    unlike: string
    countSingular: string
    countPlural: string
  }
  comments: {
    countSingular: string
    countPlural: string
  }
  commentForm: {
    placeholder: string
    submit: string
    submitting: string
    remaining: string
  }
  comment: {
    you: string
    unknown: string
  }
  overlay: {
    likesTitle: string
    commentsTitle: string
    emptyLikes: string
    emptyComments: string
    loadMore: string
    viewAllComments: string
  }
  toasts: {
    likeError: string
    commentError: string
    commentSuccess: string
    deleteSuccess: string
    deleteError: string
    loadLikesError: string
    loadCommentsError: string
  }
  likesSubtitle: string
  commentsSubtitle: string
  sortedBy: string
  sortNewest: string
  sortOldest: string
  emptyLikesTitle: string
  emptyLikesDescription: string
  emptyCommentsTitle: string
  emptyCommentsDescription: string
  deleteCommentLabel: string
  deleteCommentConfirmTitle: string
  deleteCommentConfirmDescription: string
  confirmAction: string
  cancelAction: string
}

const INLINE_COMMENT_LIMIT = 4

function formatCount(
  singularTemplate: string,
  pluralTemplate: string,
  count: number
) {
  if (count === 1) {
    return singularTemplate.replace("{count}", "1")
  }

  return pluralTemplate.replace("{count}", count.toString())
}

export function ProductFeedback({
  productId,
  dictionary,
  initialState,
}: ProductFeedbackProps) {
  const { toast } = useToast()
  const { data: session } = useSession()
  const isDesktop = useMediaQuery("(min-width: 768px)")

  const copy = React.useMemo<FeedbackDictionaryCopy>(
    () => ({
      ...dictionary,
      likesSubtitle: dictionary.likesSubtitle ?? "Team reactions",
      commentsSubtitle: dictionary.commentsSubtitle ?? "Team discussion",
      sortedBy: dictionary.sortedBy ?? "Sorted by",
      sortNewest: dictionary.sortNewest ?? "Newest",
      sortOldest: dictionary.sortOldest ?? "Oldest",
      emptyLikesTitle: dictionary.emptyLikesTitle ?? "No likes yet",
      emptyLikesDescription:
        dictionary.emptyLikesDescription ??
        "When sellers react, you will see them here.",
      emptyCommentsTitle: dictionary.emptyCommentsTitle ?? "No comments yet",
      emptyCommentsDescription:
        dictionary.emptyCommentsDescription ??
        "Add the first comment to kick off team collaboration.",
      deleteCommentLabel: dictionary.deleteCommentLabel ?? "Delete comment",
      deleteCommentConfirmTitle:
        dictionary.deleteCommentConfirmTitle ?? "Delete this comment?",
      deleteCommentConfirmDescription:
        dictionary.deleteCommentConfirmDescription ??
        "This action cannot be undone.",
      confirmAction: dictionary.confirmAction ?? "Delete",
      cancelAction: dictionary.cancelAction ?? "Cancel",
    }),
    [dictionary]
  )

  const [state, setState] = React.useState<ProductFeedbackSummary>(initialState)
  const [commentValue, setCommentValue] = React.useState("")
  const [isLikePending, startLikeTransition] = React.useTransition()
  const [isCommentPending, startCommentTransition] = React.useTransition()
  const [isDeletePending, startDeleteTransition] = React.useTransition()
  const [deletingId, setDeletingId] = React.useState<number | null>(null)
  const [pendingDeleteComment, setPendingDeleteComment] =
    React.useState<CommentEntry | null>(null)
  const [commentsSortOrder, setCommentsSortOrder] =
    React.useState<CommentSortOrder>("newest")
  const [likeBurst, setLikeBurst] = React.useState(false)

  const [likesOpen, setLikesOpen] = React.useState(false)
  const [likesLoading, setLikesLoading] = React.useState(false)
  const [likes, setLikes] = React.useState<LikeViewer[]>([])
  const [likesCursor, setLikesCursor] = React.useState<number | null>(null)

  const [commentsOpen, setCommentsOpen] = React.useState(false)
  const [commentFeed, setCommentFeed] = React.useState<CommentEntry[]>(
    initialState.comments
  )
  const [commentsLoading, setCommentsLoading] = React.useState(false)
  const [commentCursor, setCommentCursor] = React.useState<number | null>(null)

  const viewerId = session?.user?.id ?? ""
  const viewerName = session?.user?.name ?? ""
  const viewerAvatar =
    (session?.user && "image" in session.user
      ? (session.user as { image?: string | null }).image
      : null) ?? null

  const likeLabel = formatCount(
    copy.likes.countSingular,
    copy.likes.countPlural,
    state.likeCount
  )
  const commentLabel = formatCount(
    copy.comments.countSingular,
    copy.comments.countPlural,
    state.commentCount
  )

  const inlineComments = React.useMemo(() => {
    if (commentsSortOrder === "newest") {
      return state.comments.slice(0, INLINE_COMMENT_LIMIT)
    }

    return [...state.comments]
      .reverse()
      .slice(0, INLINE_COMMENT_LIMIT)
      .reverse()
  }, [commentsSortOrder, state.comments])

  const hasHiddenInlineComments = state.commentCount > inlineComments.length
  const hasMoreComments = commentFeed.length < state.commentCount

  const topParticipants = React.useMemo(() => {
    const seen = new Set<string>()
    const list: { id: string; name: string; avatar: string | null }[] = []

    if (state.likedByViewer && viewerId) {
      list.push({
        id: viewerId,
        name: viewerName || copy.comment.you,
        avatar: viewerAvatar,
      })
      seen.add(viewerId)
    }

    state.comments.forEach((comment) => {
      if (seen.has(comment.author.id)) return
      list.push({
        id: comment.author.id,
        name: comment.author.name || copy.comment.unknown,
        avatar: comment.author.avatar,
      })
      seen.add(comment.author.id)
    })

    return list.slice(0, 4)
  }, [
    copy.comment.unknown,
    copy.comment.you,
    state.comments,
    state.likedByViewer,
    viewerAvatar,
    viewerId,
    viewerName,
  ])

  React.useEffect(() => {
    setCommentFeed((prev) => mergeCommentEntries(prev, state.comments))
  }, [state.comments])

  React.useEffect(() => {
    if (!likeBurst) return

    const timeout = window.setTimeout(() => {
      setLikeBurst(false)
    }, 260)

    return () => window.clearTimeout(timeout)
  }, [likeBurst])

  const loadLikes = React.useCallback(
    async (cursor?: number) => {
      setLikesLoading(true)
      try {
        const result = await fetchProductLikes({ productId, cursor })
        if (!result.success) {
          toast({
            variant: "destructive",
            description: copy.toasts.loadLikesError,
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
          description: copy.toasts.loadLikesError,
        })
      } finally {
        setLikesLoading(false)
      }
    },
    [copy.toasts.loadLikesError, productId, toast]
  )

  const loadComments = React.useCallback(
    async (cursor?: number) => {
      setCommentsLoading(true)
      try {
        const result = await fetchProductComments({ productId, cursor })
        if (!result.success) {
          toast({
            variant: "destructive",
            description: copy.toasts.loadCommentsError,
          })
          return
        }

        setCommentFeed((prev) => mergeCommentEntries(prev, result.comments))
        setCommentCursor(result.nextCursor ?? null)
      } catch (error) {
        console.error("fetchProductComments failed", error)
        toast({
          variant: "destructive",
          description: copy.toasts.loadCommentsError,
        })
      } finally {
        setCommentsLoading(false)
      }
    },
    [copy.toasts.loadCommentsError, productId, toast]
  )

  React.useEffect(() => {
    if (likesOpen && likes.length === 0 && !likesLoading) {
      loadLikes()
    }
  }, [likes.length, likesLoading, likesOpen, loadLikes])

  React.useEffect(() => {
    if (
      commentsOpen &&
      commentFeed.length === 0 &&
      state.commentCount > 0 &&
      !commentsLoading
    ) {
      loadComments()
    }
  }, [
    commentFeed.length,
    commentsLoading,
    commentsOpen,
    loadComments,
    state.commentCount,
  ])

  const handleToggleLike = React.useCallback(() => {
    if (isLikePending) return

    const previousState = state
    const previousLikes = likes
    const shouldUpdateLikesList = likesOpen || likes.length > 0
    const liked = !previousState.likedByViewer
    const optimisticLikeCount = Math.max(
      0,
      previousState.likeCount + (liked ? 1 : -1)
    )

    setState((prev) => ({
      ...prev,
      likedByViewer: liked,
      likeCount: optimisticLikeCount,
    }))
    setLikeBurst(true)

    if (shouldUpdateLikesList && session?.user?.id) {
      if (liked) {
        const entry: LikeViewer = {
          id: session.user.id,
          name: session.user.name ?? copy.comment.you,
          avatar: viewerAvatar,
          createdAt: new Date(),
          isViewer: true,
        }

        setLikes((prev) => mergeLikeViewers(prev, [entry]))
      } else {
        setLikes((prev) => prev.filter((like) => like.id !== session.user?.id))
      }
    }

    startLikeTransition(async () => {
      const result = await toggleProductLike(productId)

      if (!result.success) {
        setState(previousState)
        if (shouldUpdateLikesList) {
          setLikes(previousLikes)
        }
        toast({
          variant: "destructive",
          description: copy.toasts.likeError,
        })
        return
      }

      setState((prev) => ({
        ...prev,
        likeCount: result.likeCount,
        likedByViewer: result.liked,
      }))

      if (!shouldUpdateLikesList || !session?.user?.id) {
        return
      }

      if (result.liked) {
        const entry: LikeViewer = {
          id: session.user.id,
          name: session.user.name ?? copy.comment.you,
          avatar: viewerAvatar,
          createdAt: new Date(),
          isViewer: true,
        }

        setLikes((prev) => mergeLikeViewers(prev, [entry]))
        return
      }

      setLikes((prev) => prev.filter((like) => like.id !== session.user?.id))
    })
  }, [
    copy.comment.you,
    copy.toasts.likeError,
    isLikePending,
    likes,
    likesOpen,
    productId,
    session?.user?.id,
    session?.user?.name,
    startLikeTransition,
    state,
    toast,
    viewerAvatar,
  ])

  const handleSubmitComment = React.useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()

      if (isCommentPending || !commentValue.trim()) {
        return
      }

      const content = commentValue.trim()

      startCommentTransition(async () => {
        const result = await addProductComment({
          productId,
          content,
        })

        if (!result.success || !result.comment) {
          toast({
            variant: "destructive",
            description: copy.toasts.commentError,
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

        setCommentFeed((prev) => mergeCommentEntries(prev, [result.comment]))
        setCommentValue("")

        toast({
          description: copy.toasts.commentSuccess,
        })
      })
    },
    [
      commentValue,
      copy.toasts.commentError,
      copy.toasts.commentSuccess,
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
        const result = await deleteProductComment({
          productId,
          commentId,
        })

        if (!result.success) {
          toast({
            variant: "destructive",
            description: copy.toasts.deleteError,
          })
          setDeletingId(null)
          return
        }

        setState((prev) => ({
          ...prev,
          commentCount: result.commentCount,
          comments: prev.comments.filter((comment) => comment.id !== commentId),
        }))
        setCommentFeed((prev) =>
          prev.filter((comment) => comment.id !== commentId)
        )

        setDeletingId(null)
        toast({
          description: copy.toasts.deleteSuccess,
        })
      })
    },
    [
      copy.toasts.deleteError,
      copy.toasts.deleteSuccess,
      isDeletePending,
      productId,
      startDeleteTransition,
      toast,
    ]
  )

  return (
    <>
      <Card className="overflow-hidden border border-border/60 bg-card shadow-sm product-info-card">
        <div className="space-y-4 border-b border-border/60 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 px-5 py-6 text-slate-100">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-200/70">
                {copy.title}
              </p>
              <h3 className="text-lg font-semibold leading-tight">
                {copy.subtitle}
              </h3>
            </div>

            <Button
              size="sm"
              onClick={handleToggleLike}
              disabled={isLikePending}
              className={cn(
                "h-9 gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-white shadow-sm backdrop-blur hover:bg-white/20",
                state.likedByViewer &&
                  "border-emerald-300/30 bg-emerald-400/20 text-emerald-100 hover:bg-emerald-400/25"
              )}
            >
              {isLikePending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ThumbsUp
                  className={cn(
                    "h-4 w-4 transition-transform",
                    likeBurst ? "scale-125" : "scale-100",
                    state.likedByViewer ? "fill-current" : ""
                  )}
                />
              )}
              <span>
                {state.likedByViewer ? copy.likes.unlike : copy.likes.like}
              </span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {topParticipants.length > 0 ? (
                <div className="flex -space-x-2 rtl:space-x-reverse">
                  {topParticipants.map((participant) => (
                    <Avatar
                      key={participant.id}
                      className="h-9 w-9 border-2 border-slate-700 bg-slate-900 text-slate-100"
                    >
                      {participant.avatar ? (
                        <AvatarImage
                          src={participant.avatar}
                          alt={participant.name}
                        />
                      ) : (
                        <AvatarFallback>
                          {getInitials(participant.name)}
                        </AvatarFallback>
                      )}
                    </Avatar>
                  ))}
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-slate-200">
                  <Users className="h-3.5 w-3.5" />
                  <span>{copy.emptyLikesTitle}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                className="h-9 rounded-full bg-white/10 px-3 text-xs text-slate-100 hover:bg-white/20"
                onClick={() => setLikesOpen(true)}
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>{likeLabel}</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-9 rounded-full bg-white/10 px-3 text-xs text-slate-100 hover:bg-white/20"
                onClick={() => setCommentsOpen(true)}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{commentLabel}</span>
              </Button>
            </div>
          </div>
        </div>

        <CardContent className="space-y-5 p-5">
          <EngagementCommentComposer
            value={commentValue}
            onChange={setCommentValue}
            onSubmit={handleSubmitComment}
            isSubmitting={isCommentPending}
            placeholder={copy.commentForm.placeholder}
            submitLabel={copy.commentForm.submit}
            submittingLabel={copy.commentForm.submitting}
            remainingLabel={copy.commentForm.remaining}
            avatarName={viewerName || copy.comment.you}
            avatarImage={viewerAvatar}
            maxLength={COMMENT_LIMIT}
          />

          <EngagementSortToggle
            value={commentsSortOrder}
            onValueChange={setCommentsSortOrder}
            sortedByLabel={copy.sortedBy}
            newestLabel={copy.sortNewest}
            oldestLabel={copy.sortOldest}
          />

          {inlineComments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-10 text-center">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MessageCircle className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {copy.empty}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {copy.emptyCommentsDescription}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <EngagementCommentsList
                comments={inlineComments}
                sortOrder={"newest"}
                viewerId={viewerId}
                youLabel={copy.comment.you}
                unknownLabel={copy.comment.unknown}
                isLoading={false}
                loadingLabel={copy.overlay.commentsTitle}
                emptyTitle={copy.emptyCommentsTitle}
                emptyDescription={copy.emptyCommentsDescription}
                deleteLabel={copy.deleteCommentLabel}
                deletingId={deletingId}
                onDeleteRequest={(comment) => {
                  setPendingDeleteComment(comment)
                }}
              />

              {(hasHiddenInlineComments || state.commentCount > 0) && (
                <Button
                  variant="outline"
                  className="h-11 w-full rounded-xl border-border/70 text-sm font-semibold"
                  onClick={() => setCommentsOpen(true)}
                >
                  {copy.overlay.viewAllComments.replace(
                    "{count}",
                    state.commentCount.toString()
                  )}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <EngagementOverlayShell
        open={likesOpen}
        onOpenChange={setLikesOpen}
        isDesktop={isDesktop}
        title={copy.overlay.likesTitle}
        subtitle={copy.likesSubtitle}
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
                copy.overlay.loadMore
              )}
            </Button>
          ) : null
        }
        dialogClassName="sm:max-w-xl"
      >
        <EngagementLikesList
          likes={likes}
          isLoading={likesLoading}
          totalCount={state.likeCount}
          loadingLabel={copy.overlay.likesTitle}
          emptyTitle={copy.emptyLikesTitle}
          emptyDescription={copy.emptyLikesDescription}
          viewerLabel={copy.comment.you}
        />
      </EngagementOverlayShell>

      <EngagementOverlayShell
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
        isDesktop={isDesktop}
        title={copy.overlay.commentsTitle}
        subtitle={copy.commentsSubtitle}
        countLabel={commentLabel}
        icon={<MessageCircle className="h-3.5 w-3.5" />}
        toolbar={
          <EngagementSortToggle
            value={commentsSortOrder}
            onValueChange={setCommentsSortOrder}
            sortedByLabel={copy.sortedBy}
            newestLabel={copy.sortNewest}
            oldestLabel={copy.sortOldest}
          />
        }
        footer={
          hasMoreComments ? (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                const cursor =
                  commentCursor ?? commentFeed[commentFeed.length - 1]?.id
                if (!cursor) {
                  return
                }

                void loadComments(cursor)
              }}
              disabled={
                commentsLoading ||
                (!commentCursor && !commentFeed[commentFeed.length - 1]?.id)
              }
            >
              {commentsLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                copy.overlay.loadMore
              )}
            </Button>
          ) : null
        }
        dialogClassName="sm:max-w-3xl"
      >
        <EngagementCommentsList
          comments={commentFeed}
          sortOrder={commentsSortOrder}
          totalCount={state.commentCount}
          viewerId={viewerId}
          youLabel={copy.comment.you}
          unknownLabel={copy.comment.unknown}
          isLoading={commentsLoading}
          loadingLabel={copy.overlay.commentsTitle}
          emptyTitle={copy.emptyCommentsTitle}
          emptyDescription={copy.emptyCommentsDescription}
          deleteLabel={copy.deleteCommentLabel}
          deletingId={deletingId}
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
        title={copy.deleteCommentConfirmTitle}
        description={copy.deleteCommentConfirmDescription}
        cancelLabel={copy.cancelAction}
        confirmLabel={copy.confirmAction}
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
