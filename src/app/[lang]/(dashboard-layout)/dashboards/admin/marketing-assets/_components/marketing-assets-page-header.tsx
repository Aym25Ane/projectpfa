"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Plus, Shapes } from "lucide-react"

import { Button } from "@/components/ui/button"
import { PermissionGate } from "@/components/auth/permission-gate"

interface MarketingAssetsPageHeaderProps {
  dictionary: any
}

export function MarketingAssetsPageHeader({
  dictionary,
}: MarketingAssetsPageHeaderProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const newAssetHref = (() => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("action", "new")
    return `${pathname}?${params.toString()}`
  })()

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
          <Shapes className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {dictionary?.header?.title || "Marketing Assets"}
          </h1>
          <p className="text-muted-foreground">
            {dictionary?.header?.description ||
              "Manage your marketing images and videos."}
          </p>
        </div>
      </div>

      <PermissionGate permission="marketing-assets:manage">
        <Button asChild>
          <Link href={newAssetHref} scroll={false}>
            <Plus className="me-2 h-4 w-4" />
            {dictionary?.header?.newBtn || "Add Asset"}
          </Link>
        </Button>
      </PermissionGate>
    </div>
  )
}
