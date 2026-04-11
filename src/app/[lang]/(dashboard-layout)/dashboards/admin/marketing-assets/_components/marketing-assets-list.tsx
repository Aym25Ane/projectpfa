"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter, useSearchParams } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import {
  Edit,
  Eye,
  EyeOff,
  MoreHorizontal,
  PlayCircle,
  Trash2,
} from "lucide-react"

import type { MarketingAssetRow } from "../types"

import { isYouTubeShorts } from "@/lib/youtube"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { deleteMarketingAssets, setMarketingAssetStatus } from "../_lib/actions"
import { AssetPreviewModal } from "./asset-preview-modal"
import { MarketingAssetForm } from "./marketing-asset-form"

interface MarketingAssetsListProps {
  items: MarketingAssetRow[]
  dictionary: any
}

function AssetThumb({
  item,
  noMediaLabel,
  isMasonry = false,
}: {
  item: MarketingAssetRow
  noMediaLabel: string
  isMasonry?: boolean
}) {
  const src =
    item.type === "VIDEO" ? item.thumbnailUrl : item.thumbnailUrl || item.url

  if (!src && item.type === "VIDEO") {
    const placeholderClasses = isMasonry
      ? "relative w-full overflow-hidden rounded-t-lg bg-muted/30"
      : "relative h-full w-full min-h-[64px] overflow-hidden rounded-lg border bg-muted/30"

    return (
      <div className={placeholderClasses}>
        <div className="flex aspect-video w-full items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <PlayCircle className="h-8 w-8" />
            <span className="text-xs">Video preview</span>
          </div>
        </div>
      </div>
    )
  }

  if (!src) {
    return (
      <div className="flex aspect-square h-full w-full items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
        {noMediaLabel}
      </div>
    )
  }

  if (isMasonry) {
    const isShorts = item.type === "VIDEO" && isYouTubeShorts(item.url)
    return (
      <div className="relative w-full overflow-hidden rounded-t-lg bg-muted/20">
        <img
          src={src}
          alt={item.title || "Asset"}
          className="h-auto w-full object-cover"
          loading="lazy"
        />
        {item.type === "VIDEO" ? (
          <>
            <div className="absolute inset-0 flex items-center justify-center bg-black/35">
              <PlayCircle className="h-10 w-10 text-white" />
            </div>
            {isShorts && (
              <span className="absolute top-2 left-2 inline-flex items-center rounded-md bg-red-600/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Shorts
              </span>
            )}
          </>
        ) : null}
      </div>
    )
  }

  return (
    <div className="relative h-full w-full min-h-[64px] overflow-hidden rounded-lg border bg-muted/20">
      <Image
        src={src}
        alt={item.title || "Asset"}
        fill
        className="object-cover"
      />
      {item.type === "VIDEO" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/35">
          <PlayCircle className="h-8 w-8 text-white" />
        </div>
      ) : null}
    </div>
  )
}

function AssetActions({
  item,
  dictionary,
  onEdit,
}: {
  item: MarketingAssetRow
  dictionary: any
  onEdit: (item: MarketingAssetRow) => void
}) {
  const [isPending, startTransition] = React.useTransition()

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="secondary"
          className="h-8 w-8 bg-background/80 backdrop-blur-sm"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onSelect={() => onEdit(item)}>
          <Edit className="me-2 h-4 w-4" />
          {dictionary.actions?.edit || "Edit"}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={isPending}
          onSelect={() => {
            startTransition(async () => {
              const result = await setMarketingAssetStatus({
                ids: [item.id],
                isActive: !item.isActive,
              })

              if (result.error) {
                toast.error(result.error)
                return
              }

              toast.success(
                item.isActive
                  ? dictionary.actions?.archivedToast || "Deactivated"
                  : dictionary.actions?.publishedToast || "Activated"
              )
            })
          }}
        >
          {item.isActive ? (
            <>
              <EyeOff className="me-2 h-4 w-4" />
              {dictionary.actions?.archive || "Deactivate"}
            </>
          ) : (
            <>
              <Eye className="me-2 h-4 w-4" />
              {dictionary.actions?.publish || "Activate"}
            </>
          )}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          disabled={isPending}
          onSelect={() => {
            startTransition(async () => {
              const result = await deleteMarketingAssets({ ids: [item.id] })
              if (result.error) {
                toast.error(result.error)
                return
              }

              toast.success(dictionary.actions?.deletedToast || "Deleted")
            })
          }}
        >
          <Trash2 className="me-2 h-4 w-4" />
          {dictionary.actions?.delete || "Delete"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function MarketingAssetsList({
  items,
  dictionary,
}: MarketingAssetsListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const view = searchParams.get("view") ?? "grid"
  const action = searchParams.get("action")
  const isAddingNew = action === "new"

  const [editingAsset, setEditingAsset] =
    React.useState<MarketingAssetRow | null>(null)
  const [previewAsset, setPreviewAsset] =
    React.useState<MarketingAssetRow | null>(null)

  const handleEdit = React.useCallback((item: MarketingAssetRow) => {
    setEditingAsset(item)
  }, [])

  const handlePreview = React.useCallback((item: MarketingAssetRow) => {
    setPreviewAsset(item)
  }, [])

  const handleCloseNew = () => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("action")
    router.replace(`?${params.toString()}`, { scroll: false })
  }

  const renderContent = () => {
    if (items.length === 0) {
      return (
        <div className="rounded-xl border border-dashed px-6 py-16 text-center">
          <p className="text-sm font-medium">
            {dictionary.empty?.title || "No assets found"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {dictionary.empty?.description ||
              "Upload an image or add a video URL."}
          </p>
        </div>
      )
    }

    if (view === "table") {
      return (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">
                    {dictionary.table?.thumbnail || "Media"}
                  </TableHead>
                  <TableHead>{dictionary.table?.title || "Title"}</TableHead>
                  <TableHead>{dictionary.table?.type || "Type"}</TableHead>
                  <TableHead>{dictionary.table?.status || "Status"}</TableHead>
                  <TableHead>{dictionary.table?.createdAt || "Date"}</TableHead>
                  <TableHead className="w-[64px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="p-2">
                      <button
                        type="button"
                        className="h-16 w-16"
                        onClick={() => handlePreview(item)}
                      >
                        <AssetThumb
                          item={item}
                          noMediaLabel={dictionary.labels?.noMedia || "None"}
                        />
                      </button>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handlePreview(item)}
                        className="font-medium text-left hover:underline"
                      >
                        {item.title}
                      </button>
                    </TableCell>
                    <TableCell>
                      {item.type === "IMAGE"
                        ? dictionary.labels?.image || "Image"
                        : dictionary.labels?.video || "Video"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.isActive ? "default" : "secondary"}>
                        {item.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(item.createdAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      <div onClick={(event) => event.stopPropagation()}>
                        <AssetActions
                          item={item}
                          dictionary={dictionary}
                          onEdit={handleEdit}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )
    }

    return (
      <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 space-y-6 pb-20">
        {items.map((item) => (
          <div key={item.id} className="break-inside-avoid">
            <Card
              className="overflow-hidden flex flex-col group transition-all duration-300 hover:shadow-lg cursor-pointer"
              role="button"
              tabIndex={0}
              onClick={() => handlePreview(item)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  handlePreview(item)
                }
              }}
            >
              <CardContent className="p-0 flex flex-col relative">
                <div className="relative w-full bg-muted">
                  <AssetThumb
                    item={item}
                    noMediaLabel={dictionary.labels?.noMedia || "None"}
                    isMasonry={true}
                  />
                  <div
                    className="absolute end-3 top-3 z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <AssetActions
                      item={item}
                      dictionary={dictionary}
                      onEdit={handleEdit}
                    />
                  </div>
                </div>
                <div className="space-y-3 p-4">
                  <div className="space-y-1">
                    <p className="line-clamp-1 text-sm font-semibold leading-tight">
                      {item.title}
                    </p>
                    {item.description && (
                      <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex gap-2">
                      <Badge
                        variant="outline"
                        className="text-[10px] uppercase font-medium tracking-wide"
                      >
                        {item.type === "VIDEO" && isYouTubeShorts(item.url)
                          ? "SHORTS"
                          : item.type}
                      </Badge>
                      <Badge
                        variant={item.isActive ? "default" : "secondary"}
                        className="text-[10px] font-medium tracking-wide"
                      >
                        {item.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      {renderContent()}

      <AssetPreviewModal
        asset={previewAsset}
        onClose={() => setPreviewAsset(null)}
        dictionary={dictionary}
      />

      {editingAsset && (
        <Dialog open={true} onOpenChange={() => setEditingAsset(null)}>
          <DialogContent className="max-w-3xl lg:max-w-4xl max-h-[90vh] gap-0 p-0 overflow-hidden bg-background rounded-3xl border-border/50 shadow-2xl flex flex-col focus:outline-none">
            <DialogHeader className="space-y-0 px-4 py-4 md:px-5 border-b border-border/40 shrink-0 bg-muted/10">
              <DialogTitle className="text-xl md:text-2xl tracking-tight">
                {dictionary.editPage?.title || "Edit Marketing Asset"}
              </DialogTitle>
              <DialogDescription>
                {dictionary.editPage?.description ||
                  "Update the details of this asset."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto">
              <MarketingAssetForm
                mode="edit"
                dictionary={dictionary}
                inModal
                initialValues={{
                  id: editingAsset.id,
                  title: editingAsset.title || "",
                  description: editingAsset.description,
                  type: editingAsset.type,
                  isActive: editingAsset.isActive,
                  url: editingAsset.url,
                  thumbnailUrl: editingAsset.thumbnailUrl,
                  tagIds: [],
                }}
                onClose={() => setEditingAsset(null)}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {isAddingNew && (
        <Dialog open={true} onOpenChange={() => handleCloseNew()}>
          <DialogContent className="max-w-3xl lg:max-w-4xl max-h-[90vh] gap-0 p-0 overflow-hidden bg-background rounded-3xl border-border/50 shadow-2xl flex flex-col focus:outline-none">
            <DialogHeader className="space-y-0 px-4 py-4 md:px-5 border-b border-border/40 shrink-0 bg-muted/10">
              <DialogTitle className="text-xl md:text-2xl tracking-tight">
                {dictionary.newPage?.title || "Add New Asset"}
              </DialogTitle>
              <DialogDescription>
                {dictionary.newPage?.description ||
                  "Upload a new image or video for your marketing campaigns."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto">
              <MarketingAssetForm
                mode="create"
                dictionary={dictionary}
                inModal
                onClose={() => handleCloseNew()}
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
