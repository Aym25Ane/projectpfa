"use client"

import * as React from "react"

import type { WhatsappReminderDictionary } from "../types"
import type { PreviewBlock } from "./preview-types"

import { Button } from "@/components/ui/button"

interface MessagePreviewCardProps {
  dictionary: WhatsappReminderDictionary["preview"]
  previewBlocks: PreviewBlock[]
  onCopyMessage: (content: string) => void
}

export const MessagePreviewCard = React.memo(function MessagePreviewCard({
  dictionary,
  previewBlocks,
  onCopyMessage,
}: MessagePreviewCardProps) {
  if (previewBlocks.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{dictionary.empty}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {previewBlocks.map((message) => (
        <div key={message.id} className="overflow-hidden rounded-md border">
          <div className="flex items-center justify-between gap-3 border-b bg-muted/60 px-3 py-2">
            <p className="text-sm font-medium">{message.label}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCopyMessage(message.content)}
            >
              {dictionary.copy}
            </Button>
          </div>
          <pre className="whitespace-pre-wrap bg-background px-3 py-3 text-sm">
            {message.content}
          </pre>
        </div>
      ))}
    </div>
  )
})
