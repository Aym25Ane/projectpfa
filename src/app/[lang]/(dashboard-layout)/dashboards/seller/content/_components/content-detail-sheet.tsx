"use client"

import * as React from "react"
import { X } from "lucide-react"

import type {
  SellerContentHubDictionary,
  SellerContentItem,
} from "../_lib/types"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { markContentAsRead } from "../_lib/actions"
import { ContentDetailArticle } from "./content-detail-article"

interface ContentDetailSheetProps {
  dictionary: SellerContentHubDictionary
  content: SellerContentItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ContentDetailSheet({
  dictionary,
  content,
  open,
  onOpenChange,
}: ContentDetailSheetProps) {
  React.useEffect(() => {
    if (open && content && !content.isRead) {
      void markContentAsRead(content.id)
    }
  }, [content, open])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="sr-only">
          <SheetTitle>{content?.title ?? dictionary.detail.title}</SheetTitle>
        </SheetHeader>

        <div className="pointer-events-none sticky top-0 z-20 flex justify-end p-4">
          <SheetClose asChild>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={dictionary.detail.close}
              className="pointer-events-auto rounded-full border border-border/60 bg-background/95 shadow-sm backdrop-blur"
            >
              <X className="h-4 w-4" />
            </Button>
          </SheetClose>
        </div>

        {!content ? (
          <DrawerSkeleton />
        ) : (
          <div className="-mt-[4.5rem]">
            <ContentDetailArticle dictionary={dictionary} content={content} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function DrawerSkeleton() {
  return (
    <div className="p-6">
      <div className="flex flex-col gap-4 p-1">
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-6 w-3/4 rounded" />
        <Skeleton className="h-3 w-1/2 rounded" />
        <div className="mt-2 flex flex-col gap-2">
          <Skeleton className="h-3 w-full rounded" />
          <Skeleton className="h-3 w-[95%] rounded" />
          <Skeleton className="h-3 w-[88%] rounded" />
          <Skeleton className="h-3 w-[70%] rounded" />
        </div>
      </div>
    </div>
  )
}
