"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import type {
  SellerContentHubDictionary,
  SellerContentItem,
} from "../_lib/types"

import { Button } from "@/components/ui/button"
import { Shell } from "@/components/shell"
import { markContentAsRead } from "../_lib/actions"
import { ContentDetailArticle } from "./content-detail-article"

interface ContentDetailViewProps {
  dictionary: SellerContentHubDictionary
  content: SellerContentItem
}

export function ContentDetailView({
  dictionary,
  content,
}: ContentDetailViewProps) {
  const router = useRouter()
  const params = useParams<{ lang: string }>()

  React.useEffect(() => {
    if (!content.isRead) {
      void markContentAsRead(content.id)
    }
  }, [content.id, content.isRead])

  return (
    <Shell className="max-w-5xl">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            router.push(`/${params.lang}/dashboards/seller/content`)
          }
        >
          <ArrowLeft className="mr-1 h-4 w-4" />
          {dictionary.detail.back}
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
        <ContentDetailArticle dictionary={dictionary} content={content} />
      </div>
    </Shell>
  )
}
