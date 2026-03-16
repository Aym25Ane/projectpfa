"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Megaphone,
  Pin,
} from "lucide-react"

import type { ContentStats } from "../_lib/queries"
import type { ContentWithAuthor } from "../types"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ContentGridCard } from "./content-grid-card"
import { DeleteContentDialog } from "./delete-content-dialog"

interface ContentPageBodyProps {
  promises: Promise<
    [
      {
        data: ContentWithAuthor[]
        pageCount: number
        totalCount: number
      },
      ContentStats,
    ]
  >
}

const STAT_CONFIG = [
  {
    key: "total" as const,
    label: "Total",
    icon: FileText,
    color: "text-gray-600 dark:text-gray-400",
    bg: "bg-gray-500/10",
  },
  {
    key: "published" as const,
    label: "Published",
    icon: BookOpen,
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  {
    key: "draft" as const,
    label: "Drafts",
    icon: Megaphone,
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-500/10",
  },
  {
    key: "pinned" as const,
    label: "Pinned",
    icon: Pin,
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-500/10",
  },
] as const

export function ContentPageBody({ promises }: ContentPageBodyProps) {
  const [contentResult, stats] = React.use(promises)
  const router = useRouter()
  const searchParams = useSearchParams()

  const [deleteTarget, setDeleteTarget] =
    React.useState<ContentWithAuthor | null>(null)

  const currentPage = Number(searchParams.get("page") ?? "1")
  const { data: items, pageCount, totalCount } = contentResult

  function navigatePage(page: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("page", String(page))
    router.push(`?${params.toString()}`)
  }

  return (
    <>
      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STAT_CONFIG.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.key}>
              <CardContent className="flex items-center gap-3 p-4">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${stat.bg}`}
                >
                  <Icon className={`size-5 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-muted-foreground text-sm">{stat.label}</p>
                  <p className="text-2xl font-bold">{stats[stat.key]}</p>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Content grid */}
      {items.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ContentGridCard
              key={item.id}
              content={item}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      ) : (
        <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed">
          <div className="text-center">
            <FileText className="text-muted-foreground mx-auto size-10" />
            <h3 className="mt-2 font-semibold">No content found</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              Try adjusting your filters or create new content.
            </p>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground text-sm">
            Page {currentPage} of {pageCount} · {totalCount} items
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigatePage(currentPage - 1)}
              disabled={currentPage <= 1}
            >
              <ChevronLeft className="mr-1 size-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigatePage(currentPage + 1)}
              disabled={currentPage >= pageCount}
            >
              Next
              <ChevronRight className="ml-1 size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Delete dialog */}
      <DeleteContentDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        content={deleteTarget ? [deleteTarget] : []}
        showTrigger={false}
        onSuccess={() => setDeleteTarget(null)}
      />
    </>
  )
}
