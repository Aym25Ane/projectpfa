"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import { Edit, Eye, EyeOff, MoreVertical, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toggleBannerActive } from "../_lib/actions"

interface BannerGridCardProps {
  banner: {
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
  }
  onDelete: (banner: BannerGridCardProps["banner"]) => void
}

export function BannerGridCard({ banner, onDelete }: BannerGridCardProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  function handleToggleActive(e: React.MouseEvent) {
    e.stopPropagation()
    startTransition(async () => {
      const { error } = await toggleBannerActive({
        ids: [banner.id],
        isActive: !banner.isActive,
      })
      if (error) {
        toast.error(error)
        return
      }
      toast.success(banner.isActive ? "Banner deactivated" : "Banner activated")
    })
  }

  return (
    <Card
      className="group cursor-pointer overflow-hidden transition-all hover:shadow-md hover:ring-1 hover:ring-border"
      onClick={() => router.push(`/dashboards/admin/banners/${banner.id}/edit`)}
    >
      {banner.imageUrl ? (
        <div className="relative aspect-[2/1] overflow-hidden">
          <img
            src={banner.imageUrl}
            alt={banner.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-black/30" />
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <h3 className="line-clamp-1 font-semibold text-white">
              {banner.title}
            </h3>
            {banner.description && (
              <p className="mt-0.5 line-clamp-1 text-sm text-white/80">
                {banner.description}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div
          className="flex h-24 items-center px-4"
          style={{
            backgroundColor:
              banner.backgroundColor &&
              /^#[0-9A-Fa-f]{6}$/.test(banner.backgroundColor)
                ? banner.backgroundColor
                : undefined,
          }}
        >
          <div>
            <h3
              className="line-clamp-1 font-semibold"
              style={{
                color:
                  banner.textColor && /^#[0-9A-Fa-f]{6}$/.test(banner.textColor)
                    ? banner.textColor
                    : undefined,
              }}
            >
              {banner.title}
            </h3>
            {banner.description && (
              <p
                className="mt-0.5 line-clamp-1 text-sm opacity-80"
                style={{
                  color:
                    banner.textColor &&
                    /^#[0-9A-Fa-f]{6}$/.test(banner.textColor)
                      ? banner.textColor
                      : undefined,
                }}
              >
                {banner.description}
              </p>
            )}
          </div>
        </div>
      )}

      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge
              variant={banner.isActive ? "default" : "secondary"}
              className="text-xs"
            >
              {banner.isActive ? "Active" : "Inactive"}
            </Badge>
            {banner.ctaLabel && (
              <Badge variant="outline" className="text-xs">
                CTA: {banner.ctaLabel}
              </Badge>
            )}
            <span className="text-xs text-muted-foreground">
              P{banner.priority}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {format(new Date(banner.createdAt), "MMM d, yyyy")}
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger
                onClick={(e) => e.stopPropagation()}
                className="opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
              >
                <MoreVertical className="size-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    router.push(`/dashboards/admin/banners/${banner.id}/edit`)
                  }}
                >
                  <Edit className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={handleToggleActive}
                  disabled={isPending}
                >
                  {banner.isActive ? (
                    <>
                      <EyeOff className="mr-2 size-4" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <Eye className="mr-2 size-4" />
                      Activate
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(banner)
                  }}
                >
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
