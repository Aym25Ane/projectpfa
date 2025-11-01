"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, SendHorizonal } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { createMessage } from "../_lib/actions"

interface TicketReplyFormProps {
  ticketId: string
  disabled?: boolean
  placeholder?: string
  dictionary?: {
    placeholder?: string
    closedPlaceholder?: string
    warning?: string
    success?: string
    error?: string
    sendAriaLabel?: string
    disabledHint?: string
  }
}

export function TicketReplyForm({
  ticketId,
  disabled,
  placeholder,
  dictionary,
}: TicketReplyFormProps) {
  const [content, setContent] = useState("")
  const [isPending, startTransition] = useTransition()
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!textareaRef.current) return

    const textarea = textareaRef.current
    const baseHeight = 48

    textarea.style.height = "auto"
    const nextHeight = Math.min(
      Math.max(textarea.scrollHeight, baseHeight),
      240
    )
    textarea.style.height = `${nextHeight}px`
  }, [content])

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!content.trim()) {
      toast.warning(
        dictionary?.warning ?? "Please enter a message before sending."
      )
      return
    }

    startTransition(async () => {
      const result = await createMessage({
        ticketId,
        content,
        isInternal: false,
      })

      if (result?.error) {
        toast.error(
          result.error ?? dictionary?.error ?? "Failed to send message."
        )
        return
      }

      toast.success(dictionary?.success ?? "Message sent!")
      setContent("")
      router.refresh()
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-border/40 bg-muted/30 px-4 py-3 shadow-sm"
    >
      <div className="flex items-end gap-3 sm:items-center sm:gap-4">
        <div className="flex-1">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder={
              disabled
                ? (dictionary?.closedPlaceholder ?? "This ticket is closed.")
                : (placeholder ?? dictionary?.placeholder ?? "Write a message")
            }
            disabled={disabled || isPending}
            rows={1}
            className="max-h-60 min-h-12 w-full resize-none rounded-full border-0 bg-background px-4 py-3 text-sm leading-6 shadow-inner focus-visible:outline-hidden focus-visible:ring-0 disabled:bg-muted/60"
          />
        </div>
        <Button
          type="submit"
          size="icon"
          className="size-10 rounded-full bg-emerald-500 text-emerald-50 hover:bg-emerald-500/90"
          disabled={disabled || isPending}
          aria-label={dictionary?.sendAriaLabel ?? "Send message"}
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <SendHorizonal className="size-4" aria-hidden />
          )}
        </Button>
      </div>
      {disabled ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {dictionary?.disabledHint ??
            "This ticket is closed. You can no longer reply."}
        </p>
      ) : null}
    </form>
  )
}
