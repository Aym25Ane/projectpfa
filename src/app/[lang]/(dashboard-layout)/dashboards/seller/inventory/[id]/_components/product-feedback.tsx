"use client"

import * as React from "react"
import { useSession } from "next-auth/react"
import {
  Loader2,
  MessageCircle,
  Send,
  ThumbsUp,
  Trash2,
  Users,
} from "lucide-react"

import type { SellerDashboardDictionary } from "@/types"
import type { ProductCommentDetail, ProductFeedbackSummary } from "../types"

import { cn, formatDistance } from "@/lib/utils"

import { useMediaQuery } from "@/hooks/use-media-query"
import { useToast } from "@/hooks/use-toast"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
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
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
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

interface LikeViewer {
  id: string
  name: string
  avatar: string | null
  createdAt: Date
  isViewer: boolean
}

const COMMENT_LIMIT = 500
const INLINE_COMMENT_LIMIT = 4

function getInitials(value: string) {
  return (
    value
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  )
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

function mergeComments(
  existing: ProductCommentDetail[],
  incoming: ProductCommentDetail[]
) {
  const map = new Map<number, ProductCommentDetail>()
  for (const comment of [...incoming, ...existing]) {
    map.set(comment.id, comment)
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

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

  const [state, setState] = React.useState<ProductFeedbackSummary>(initialState)
  const [commentValue, setCommentValue] = React.useState("")
  const [isLikePending, startLikeTransition] = React.useTransition()
  const [isCommentPending, startCommentTransition] = React.useTransition()
  const [deletingId, setDeletingId] = React.useState<number | null>(null)

  const [likesOpen, setLikesOpen] = React.useState(false)
  const [likesLoading, setLikesLoading] = React.useState(false)
  const [likes, setLikes] = React.useState<LikeViewer[]>([])
  const [likesCursor, setLikesCursor] = React.useState<number | null>(null)

  const [commentsOpen, setCommentsOpen] = React.useState(false)
  const [commentFeed, setCommentFeed] = React.useState<ProductCommentDetail[]>(
    initialState.comments
  )
  const [commentsLoading, setCommentsLoading] = React.useState(false)

  const viewerId = session?.user?.id ?? ""
  const viewerName = session?.user?.name ?? ""
  const viewerAvatar =
    (session?.user && "image" in session.user
      ? (session.user as { image?: string | null }).image
      : null) ?? null
  const viewerInitials = React.useMemo(
    () => getInitials(viewerName || dictionary.comment.you),
    [dictionary.comment.you, viewerName]
  )

  const remainingCharacters = COMMENT_LIMIT - commentValue.length
  const inlineComments = state.comments.slice(0, INLINE_COMMENT_LIMIT)
  const hasHiddenInlineComments = state.comments.length > INLINE_COMMENT_LIMIT
  const hasMoreComments = commentFeed.length < state.commentCount

  const likeLabel = formatCount(
    dictionary.likes.countSingular,
    dictionary.likes.countPlural,
    state.likeCount
  )

  const commentLabel = formatCount(
    dictionary.comments.countSingular,
    dictionary.comments.countPlural,
    state.commentCount
  )

  const topParticipants = React.useMemo(() => {
    const seen = new Set<string>()
    const list: { id: string; name: string; avatar: string | null }[] = []

    if (state.likedByViewer && viewerId) {
      list.push({
        id: viewerId,
        name: viewerName || dictionary.comment.you,
        avatar: viewerAvatar,
      })
      seen.add(viewerId)
    }

    state.comments.forEach((comment) => {
      if (seen.has(comment.author.id)) return
      list.push({
        id: comment.author.id,
        name: comment.author.name,
        avatar: comment.author.avatar,
      })
      seen.add(comment.author.id)
    })

    return list.slice(0, 4)
  }, [
    dictionary.comment.you,
    state.comments,
    state.likedByViewer,
    viewerAvatar,
    viewerId,
    viewerName,
  ])

  React.useEffect(() => {
    setCommentFeed((prev) => mergeComments(prev, state.comments))
  }, [state.comments])

  const loadLikes = React.useCallback(
    async (cursor?: number) => {
      setLikesLoading(true)
      try {
        const result = await fetchProductLikes({ productId, cursor })
        if (!result.success) {
          toast({
            variant: "destructive",
            description: dictionary.toasts.loadLikesError,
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
          description: dictionary.toasts.loadLikesError,
        })
      } finally {
        setLikesLoading(false)
      }
    },
    [dictionary.toasts.loadLikesError, productId, toast]
  )

  const loadComments = React.useCallback(
    async (cursor?: number) => {
      setCommentsLoading(true)
      try {
        const result = await fetchProductComments({ productId, cursor })
        if (!result.success) {
          toast({
            variant: "destructive",
            description: dictionary.toasts.loadCommentsError,
          })
          return
        }

        setCommentFeed((prev) => mergeComments(prev, result.comments))
      } catch (error) {
        console.error("fetchProductComments failed", error)
        toast({
          variant: "destructive",
          description: dictionary.toasts.loadCommentsError,
        })
      } finally {
        setCommentsLoading(false)
      }
    },
    [dictionary.toasts.loadCommentsError, productId, toast]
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

  const handleToggleLike = () => {
    if (isLikePending) return

    startLikeTransition(async () => {
      const result = await toggleProductLike(productId)

      if (!result.success) {
        toast({
          variant: "destructive",
          description: dictionary.toasts.likeError,
        })
        return
      }

      setState((prev) => ({
        ...prev,
        likeCount: result.likeCount,
        likedByViewer: result.liked,
      }))

      if (!session?.user?.id || !likesOpen) {
        return
      }

      if (result.liked) {
        const entry: LikeViewer = {
          id: session.user.id,
          name: session.user.name ?? dictionary.comment.you,
          avatar: viewerAvatar,
          createdAt: new Date(),
          isViewer: true,
        }

        setLikes((prev) => mergeLikes(prev, [entry]))
        return
      }

      setLikes((prev) => prev.filter((like) => like.id !== session.user?.id))
    })
  }

  const handleSubmitComment = () => {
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
          description: dictionary.toasts.commentError,
        })
        return
      }

      setState((prev) => ({
        ...prev,
        commentCount: result.commentCount,
        comments: [result.comment, ...prev.comments].slice(0, 20),
      }))

      setCommentFeed((prev) => mergeComments(prev, [result.comment]))
      setCommentValue("")

      toast({
        description: dictionary.toasts.commentSuccess,
      })
    })
  }

  const handleDeleteComment = (commentId: number) => {
    if (deletingId !== null) return

    setDeletingId(commentId)
    ;(async () => {
      const result = await deleteProductComment({
        productId,
        commentId,
      })

      if (!result.success) {
        toast({
          variant: "destructive",
          description: dictionary.toasts.deleteError,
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
        description: dictionary.toasts.deleteSuccess,
      })
    })().catch((error) => {
      console.error("deleteProductComment failed", error)
      setDeletingId(null)
      toast({
        variant: "destructive",
        description: dictionary.toasts.deleteError,
      })
    })
  }

  const handleLoadMoreComments = React.useCallback(async () => {
    if (commentsLoading) return
    if (!hasMoreComments) return

    const cursor = commentFeed[commentFeed.length - 1]?.id
    if (!cursor) return

    await loadComments(cursor)
  }, [commentFeed, commentsLoading, hasMoreComments, loadComments])

  const likesOverlayContent = (
    <div className="space-y-4">
      {likes.length === 0 && !likesLoading ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
          <Users className="h-6 w-6" />
          <p>{dictionary.overlay.emptyLikes}</p>
        </div>
      ) : (
        <ScrollArea className="max-h-[60vh] pr-3">
          <div className="space-y-3">
            {likes.map((entry) => {
              const displayName = entry.isViewer
                ? dictionary.comment.you
                : entry.name

              return (
                <div
                  key={`${entry.id}-${entry.createdAt.toString()}`}
                  className="flex items-center gap-3 rounded-lg border border-border/60 bg-muted/30 px-3 py-2"
                >
                  <Avatar className="h-9 w-9">
                    {entry.avatar ? (
                      <AvatarImage src={entry.avatar} alt={displayName} />
                    ) : (
                      <AvatarFallback>
                        {getInitials(displayName)}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{displayName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistance(new Date(entry.createdAt))}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </ScrollArea>
      )}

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
            dictionary.overlay.loadMore
          )}
        </Button>
      )}
    </div>
  )

  const commentsOverlayContent = (
    <div className="space-y-4">
      {commentFeed.length === 0 && !commentsLoading ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
          <MessageCircle className="h-6 w-6" />
          <p>{dictionary.overlay.emptyComments}</p>
        </div>
      ) : (
        <ScrollArea className="max-h-[60vh] pr-3">
          <div className="space-y-4">
            {commentFeed.map((comment) => {
              const displayName =
                comment.author.id === viewerId
                  ? dictionary.comment.you
                  : comment.author.name || dictionary.comment.unknown
              return (
                <div
                  key={comment.id}
                  className="flex gap-3 rounded-xl border border-border/60 bg-muted/30 p-3"
                >
                  <Avatar className="h-9 w-9 flex-none">
                    {comment.author.avatar ? (
                      <AvatarImage
                        src={comment.author.avatar}
                        alt={displayName}
                      />
                    ) : (
                      <AvatarFallback>
                        {getInitials(displayName)}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistance(new Date(comment.createdAt))}
                        </p>
                      </div>
                      {comment.viewerCanDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground"
                          onClick={() => handleDeleteComment(comment.id)}
                          disabled={deletingId === comment.id}
                        >
                          {deletingId === comment.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {comment.content}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </ScrollArea>
      )}

      {hasMoreComments && (
        <Button
          variant="outline"
          className="w-full"
          onClick={handleLoadMoreComments}
          disabled={commentsLoading}
        >
          {commentsLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            dictionary.overlay.loadMore
          )}
        </Button>
      )}
    </div>
  )

  return (
    <>
      <Card className="overflow-hidden border border-border/60 bg-card shadow-sm product-info-card">
        <div className="space-y-4 bg-gradient-to-br from-primary/95 via-primary to-primary/70 px-5 py-6 text-primary-foreground">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wide opacity-80">
                {dictionary.title}
              </p>
              <h3 className="mt-1 text-lg font-semibold">
                {dictionary.subtitle}
              </h3>
            </div>
            <Button
              size="sm"
              onClick={handleToggleLike}
              disabled={isLikePending}
              className={cn(
                "gap-2 rounded-full bg-white/15 px-4 text-white shadow-sm backdrop-blur hover:bg-white/20",
                state.likedByViewer && "bg-white text-primary hover:bg-white/90"
              )}
            >
              {isLikePending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ThumbsUp
                  className={cn(
                    "h-4 w-4",
                    state.likedByViewer ? "text-primary" : "text-white"
                  )}
                />
              )}
              <span>
                {state.likedByViewer
                  ? dictionary.likes.unlike
                  : dictionary.likes.like}
              </span>
            </Button>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="flex -space-x-2">
                {topParticipants.length > 0 ? (
                  topParticipants.map((participant) => (
                    <Avatar
                      key={participant.id}
                      className="h-9 w-9 border-2 border-primary/40 bg-white/10 text-white"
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
                  ))
                ) : (
                  <Avatar className="h-9 w-9 border-2 border-primary/40 bg-white/20 text-white">
                    <AvatarFallback>
                      <Users className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-medium uppercase tracking-wide text-white/80">
                <button
                  type="button"
                  className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 transition hover:bg-white/25"
                  onClick={() => setLikesOpen(true)}
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>{likeLabel}</span>
                </button>
                <button
                  type="button"
                  className="flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 transition hover:bg-white/25"
                  onClick={() => setCommentsOpen(true)}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{commentLabel}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <CardContent className="space-y-6 p-5">
          <div className="flex gap-3 rounded-2xl border border-border/60 bg-muted/30 p-4">
            <Avatar className="h-10 w-10">
              {viewerAvatar ? (
                <AvatarImage src={viewerAvatar} alt={viewerName} />
              ) : (
                <AvatarFallback>{viewerInitials}</AvatarFallback>
              )}
            </Avatar>
            <div className="flex-1 space-y-3">
              <Textarea
                placeholder={dictionary.commentForm.placeholder}
                value={commentValue}
                onChange={(event) => {
                  if (event.target.value.length <= COMMENT_LIMIT) {
                    setCommentValue(event.target.value)
                  }
                }}
                disabled={isCommentPending}
                className="min-h-[110px] resize-none border-none bg-transparent p-0 shadow-none focus-visible:ring-0"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {dictionary.commentForm.remaining.replace(
                    "{count}",
                    remainingCharacters.toString()
                  )}
                </span>
                <Button
                  size="sm"
                  onClick={handleSubmitComment}
                  disabled={isCommentPending || !commentValue.trim()}
                  className="gap-2 rounded-full"
                >
                  {isCommentPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {isCommentPending
                      ? dictionary.commentForm.submitting
                      : dictionary.commentForm.submit}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          <Separator />

          {state.comments.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-muted-foreground">
              <MessageCircle className="h-5 w-5" />
              <p>{dictionary.empty}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {inlineComments.map((comment) => {
                const displayName =
                  comment.author.id === viewerId
                    ? dictionary.comment.you
                    : comment.author.name || dictionary.comment.unknown
                return (
                  <div
                    key={comment.id}
                    className="flex gap-3 rounded-2xl border border-border/50 bg-muted/40 p-4"
                  >
                    <Avatar className="h-9 w-9 flex-none">
                      {comment.author.avatar ? (
                        <AvatarImage
                          src={comment.author.avatar}
                          alt={displayName}
                        />
                      ) : (
                        <AvatarFallback>
                          {getInitials(displayName)}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <div className="flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{displayName}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDistance(new Date(comment.createdAt))}
                          </p>
                        </div>
                        {comment.viewerCanDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground"
                            onClick={() => handleDeleteComment(comment.id)}
                            disabled={deletingId === comment.id}
                          >
                            {deletingId === comment.id ? (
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
                )
              })}

              {(hasHiddenInlineComments || state.commentCount > 0) && (
                <Button
                  variant="ghost"
                  className="w-full rounded-full border border-dashed border-border/60 text-sm text-muted-foreground hover:border-primary/40 hover:text-primary"
                  onClick={() => setCommentsOpen(true)}
                >
                  {dictionary.overlay.viewAllComments.replace(
                    "{count}",
                    state.commentCount.toString()
                  )}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {isDesktop ? (
        <>
          <Dialog open={likesOpen} onOpenChange={setLikesOpen}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{dictionary.overlay.likesTitle}</DialogTitle>
              </DialogHeader>
              {likesOverlayContent}
            </DialogContent>
          </Dialog>

          <Dialog open={commentsOpen} onOpenChange={setCommentsOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{dictionary.overlay.commentsTitle}</DialogTitle>
              </DialogHeader>
              {commentsOverlayContent}
            </DialogContent>
          </Dialog>
        </>
      ) : (
        <>
          <Drawer open={likesOpen} onOpenChange={setLikesOpen}>
            <DrawerContent>
              <DrawerHeader className="border-b px-6 py-4">
                <DrawerTitle>{dictionary.overlay.likesTitle}</DrawerTitle>
              </DrawerHeader>
              <div className="px-6 py-4">{likesOverlayContent}</div>
            </DrawerContent>
          </Drawer>

          <Drawer open={commentsOpen} onOpenChange={setCommentsOpen}>
            <DrawerContent>
              <DrawerHeader className="border-b px-6 py-4">
                <DrawerTitle>{dictionary.overlay.commentsTitle}</DrawerTitle>
              </DrawerHeader>
              <div className="px-6 py-4">{commentsOverlayContent}</div>
            </DrawerContent>
          </Drawer>
        </>
      )}
    </>
  )
}
