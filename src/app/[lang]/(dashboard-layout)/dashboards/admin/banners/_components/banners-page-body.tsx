"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ChevronLeft, ChevronRight, PanelsTopLeft } from "lucide-react"

import { Button } from "@/components/ui/button"
import { BannerGridCard } from "./banner-grid-card"
import { DeleteBannerDialog } from "./delete-banner-dialog"

interface BannersPageBodyProps {
  promises: Promise<{
    data: {
      id: string
      title: string
      description: string
      imageUrl: string | null
      backgroundColor: string | null
      textColor: string | null
      ctaLabel: string | null
      ctaLink: string | null
      priority: number
      isActive: boolean
      createdAt: Date
    }[]
    pageCount: number
    totalCount: number
  }>
}

export function BannersPageBody({ promises }: BannersPageBodyProps) {
  const result = React.use(promises)
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentPage = Number(searchParams.get("page") ?? "1")

  const [deleteTarget, setDeleteTarget] = React.useState<{
    id: string
    title: string
  } | null>(null)

  const { data: items, pageCount, totalCount } = result

  function navigatePage(page: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set("page", String(page))
    router.push(`?${params.toString()}`)
  }

  return (
    <>
      {items.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <BannerGridCard
              key={item.id}
              banner={item}
              onDelete={setDeleteTarget}
            />
          ))}
        </div>
      ) : (
        <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed">
          <div className="text-center">
            <PanelsTopLeft className="mx-auto size-10 text-muted-foreground" />
            <h3 className="mt-2 font-semibold">No banners found</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create your first banner for the seller content hub carousel.
            </p>
          </div>
        </div>
      )}

      {pageCount > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {currentPage} of {pageCount} &middot; {totalCount} items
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

      <DeleteBannerDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        banners={deleteTarget ? [deleteTarget] : []}
        showTrigger={false}
        onSuccess={() => setDeleteTarget(null)}
      />
    </>
  )
}
