"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Search,
  Truck,
  X,
} from "lucide-react"

import { formatDeliveryCopy, formatDeliveryDate, getLocalizedDeliveryStatusLabel } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"
import { formatPrice } from "@/lib/format"
import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType } from "@/types"
import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface BLParcel {
  id: string
  trackingNumber: string
  orderNumber: string
  recipientName: string
  recipientCity: string
  codAmount: number
  status: string
}

interface UnifiedBL {
  ref: string
  type: "external" | "internal"
  company: string | null
  warehouse: string | null
  parcelCount: number
  totalCodAmount: number
  createdAt: Date
  pdfUrls: {
    standard: string | null
    labelsA4: string | null
    labels10x10: string | null
  }
  parcels: BLParcel[]
}

interface UnifiedBLListTableProps {
  blList: UnifiedBL[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  externalCount: number
  internalCount: number
  currentType: "all" | "external" | "internal"
  dictionary: Record<string, any>
  locale: LocaleType
  deliveryDictionary: DictionaryType["delivery"]
}

export function UnifiedBLListTable({
  blList,
  total,
  page,
  pageSize,
  totalPages,
  externalCount,
  internalCount,
  currentType,
  dictionary,
  locale,
  deliveryDictionary,
}: UnifiedBLListTableProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(new Set())
  const [searchValue, setSearchValue] = React.useState(
    searchParams.get("search") || ""
  )

  const toggleRow = (ref: string) => {
    const newExpanded = new Set(expandedRows)
    if (newExpanded.has(ref)) {
      newExpanded.delete(ref)
    } else {
      newExpanded.add(ref)
    }
    setExpandedRows(newExpanded)
  }

  const handleSearch = (value: string) => {
    setSearchValue(value)
    const params = new URLSearchParams(searchParams.toString())
    if (value) {
      params.set("search", value)
    } else {
      params.delete("search")
    }
    params.set("page", "1") // Reset to first page
    router.push(`${pathname}?${params.toString()}`)
  }

  const clearSearch = () => {
    setSearchValue("")
    const params = new URLSearchParams(searchParams.toString())
    params.delete("search")
    params.set("page", "1")
    router.push(`${pathname}?${params.toString()}`)
  }

  const handleTypeChange = (type: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (type === "all") {
      params.delete("type")
    } else {
      params.set("type", type)
    }
    params.set("page", "1") // Reset to first page
    router.push(`${pathname}?${params.toString()}`)
  }

  if (blList.length === 0) {
    return (
      <div className="space-y-4">
        {/* Search and Type Filter */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Search Bar */}
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={
                dictionary.searchPlaceholder ??
                "Search by BL reference, order number..."
              }
              value={searchValue}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9 pr-9"
            />
            {searchValue && (
              <Button
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 p-0"
                onClick={clearSearch}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={currentType} onValueChange={handleTypeChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue
                  placeholder={dictionary.typePlaceholder ?? "Select type"}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">
                  {formatDeliveryCopy(dictionary.all ?? "All BLs ({count})", {
                    count: externalCount + internalCount,
                  })}
                </SelectItem>
                <SelectItem value="external">
                  {formatDeliveryCopy(
                    dictionary.external ?? "External ({count})",
                    { count: externalCount }
                  )}
                </SelectItem>
                <SelectItem value="internal">
                  {formatDeliveryCopy(
                    dictionary.internal ?? "Internal ({count})",
                    { count: internalCount }
                  )}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Card className="w-full">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FileText className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">
              {dictionary.noResultsTitle ?? "No BLs found"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {dictionary.noResultsDescription ??
                "No Bon de Livraison has been created yet."}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Search and Filter Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Search Bar */}
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={
              dictionary.searchPlaceholder ??
              "Search by BL reference, order number..."
            }
            value={searchValue}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-9 pr-9"
          />
          {searchValue && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-1 top-1/2 h-6 w-6 -translate-y-1/2 p-0"
              onClick={clearSearch}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Type Filter */}
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
          </div>
          <Select value={currentType} onValueChange={handleTypeChange}>
            <SelectTrigger className="w-[180px]">
              <SelectValue
                placeholder={dictionary.typePlaceholder ?? "Select type"}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {formatDeliveryCopy(dictionary.all ?? "All BLs ({count})", {
                  count: externalCount + internalCount,
                })}
              </SelectItem>
              <SelectItem value="external">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4" />
                  {formatDeliveryCopy(
                    dictionary.external ?? "External ({count})",
                    { count: externalCount }
                  )}
                </div>
              </SelectItem>
              <SelectItem value="internal">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4" />
                  {formatDeliveryCopy(
                    dictionary.internal ?? "Internal ({count})",
                    { count: internalCount }
                  )}
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stats Row */}
      <div className="flex items-center justify-end text-sm text-muted-foreground">
        <div className="flex items-center gap-4">
          <span>
            {formatDeliveryCopy(
              dictionary.showing ?? "Showing {from}-{to} of {total} BLs",
              {
                from: (page - 1) * pageSize + 1,
                to: Math.min(page * pageSize, total),
                total,
              }
            )}
          </span>
          <span>
            {formatDeliveryCopy(
              dictionary.pageStatus ?? "Page {page} of {totalPages}",
              {
                page,
                totalPages,
              }
            )}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              <TableHead>{dictionary.headers?.reference ?? "BL Reference"}</TableHead>
              <TableHead>{dictionary.headers?.type ?? "Type"}</TableHead>
              <TableHead>{dictionary.headers?.source ?? "Source"}</TableHead>
              <TableHead className="text-center">
                {dictionary.headers?.parcels ?? "Parcels"}
              </TableHead>
              <TableHead className="text-right">
                {dictionary.headers?.totalCod ?? "Total COD"}
              </TableHead>
              <TableHead>{dictionary.headers?.created ?? "Created"}</TableHead>
              <TableHead className="text-right">
                {dictionary.headers?.actions ?? "Actions"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {blList.map((bl) => (
              <React.Fragment key={bl.ref}>
                <TableRow className="cursor-pointer hover:bg-muted/50">
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={() => toggleRow(bl.ref)}
                    >
                      {expandedRows.has(bl.ref) ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </TableCell>
                  <TableCell
                    className="font-mono font-medium"
                    onClick={() => toggleRow(bl.ref)}
                  >
                    {bl.ref}
                  </TableCell>
                  <TableCell onClick={() => toggleRow(bl.ref)}>
                    <Badge
                      variant="outline"
                      className={cn(
                        bl.type === "internal"
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-blue-200 bg-blue-50 text-blue-700"
                      )}
                    >
                      {bl.type === "internal" ? (
                        <Building2 className="mr-1 h-3 w-3" />
                      ) : (
                        <Truck className="mr-1 h-3 w-3" />
                      )}
                      {bl.type === "internal"
                        ? dictionary.internalBadge ?? "Internal"
                        : dictionary.externalBadge ?? "External"}
                    </Badge>
                  </TableCell>
                  <TableCell onClick={() => toggleRow(bl.ref)}>
                    <Badge variant="secondary">
                      {bl.type === "internal"
                        ? (bl.warehouse ?? dictionary.unknown ?? "Unknown")
                        : (bl.company ?? dictionary.unknown ?? "Unknown")}
                    </Badge>
                  </TableCell>
                  <TableCell
                    className="text-center"
                    onClick={() => toggleRow(bl.ref)}
                  >
                    <Badge variant="secondary">{bl.parcelCount}</Badge>
                  </TableCell>
                  <TableCell
                    className="text-right font-medium"
                    onClick={() => toggleRow(bl.ref)}
                  >
                    {formatPrice(bl.totalCodAmount)}
                  </TableCell>
                  <TableCell onClick={() => toggleRow(bl.ref)}>
                    {formatDeliveryDate(bl.createdAt, locale, "dd/MM/yyyy HH:mm")}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!bl.pdfUrls.standard}
                        >
                          <Download className="mr-2 h-4 w-4" />
                          {dictionary.download ?? "Download"}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>
                          {dictionary.downloadOptions ?? "Download Options"}
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {bl.pdfUrls.standard && (
                          <DropdownMenuItem asChild>
                            <a
                              href={bl.pdfUrls.standard}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <FileText className="mr-2 h-4 w-4" />
                              {dictionary.standardPdf ?? "Standard PDF (BL)"}
                              <ExternalLink className="ml-auto h-3 w-3" />
                            </a>
                          </DropdownMenuItem>
                        )}
                        {bl.pdfUrls.labelsA4 && (
                          <DropdownMenuItem asChild>
                            <a
                              href={bl.pdfUrls.labelsA4}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <FileText className="mr-2 h-4 w-4" />
                              {dictionary.labelsA4 ?? "Labels A4"}
                              <ExternalLink className="ml-auto h-3 w-3" />
                            </a>
                          </DropdownMenuItem>
                        )}
                        {bl.pdfUrls.labels10x10 && (
                          <DropdownMenuItem asChild>
                            <a
                              href={bl.pdfUrls.labels10x10}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <FileText className="mr-2 h-4 w-4" />
                              {dictionary.labels10x10 ?? "Labels 10x10cm"}
                              <ExternalLink className="ml-auto h-3 w-3" />
                            </a>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>

                {/* Expanded row with parcel details */}
                {expandedRows.has(bl.ref) && (
                  <TableRow>
                    <TableCell colSpan={8} className="bg-muted/30 p-4">
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium">
                          {formatDeliveryCopy(
                            dictionary.parcelsInBl ??
                              "Parcels in this BL ({count})",
                            { count: bl.parcelCount }
                          )}
                        </h4>
                        <div className="rounded-md border bg-background">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>
                                  {dictionary.headers?.tracking ??
                                    "Tracking / Delivery #"}
                                </TableHead>
                                <TableHead>
                                  {dictionary.headers?.order ?? "Order"}
                                </TableHead>
                                <TableHead>
                                  {dictionary.headers?.recipient ?? "Recipient"}
                                </TableHead>
                                <TableHead>
                                  {dictionary.headers?.city ?? "City"}
                                </TableHead>
                                <TableHead>
                                  {dictionary.headers?.status ?? "Status"}
                                </TableHead>
                                <TableHead className="text-right">
                                  {dictionary.headers?.cod ?? "COD"}
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {bl.parcels.map((parcel) => (
                                <TableRow key={parcel.id}>
                                  <TableCell className="font-mono text-sm">
                                    {parcel.trackingNumber}
                                  </TableCell>
                                  <TableCell>{parcel.orderNumber}</TableCell>
                                  <TableCell>{parcel.recipientName}</TableCell>
                                  <TableCell>{parcel.recipientCity}</TableCell>
                                  <TableCell>
                                    <Badge
                                      variant={
                                        parcel.status === "DELIVERED"
                                          ? "default"
                                          : parcel.status === "RETURNED" ||
                                              parcel.status === "REFUSED"
                                            ? "destructive"
                                            : "secondary"
                                      }
                                    >
                                      {deliveryDictionary
                                        ? getLocalizedDeliveryStatusLabel(
                                            parcel.status,
                                            locale,
                                            deliveryDictionary
                                          )
                                        : parcel.status.replace(/_/g, " ")}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    {formatPrice(parcel.codAmount)}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString())
              params.set("page", String(page - 1))
              router.push(`${pathname}?${params.toString()}`)
            }}
          >
            {dictionary.previous ?? "Previous"}
          </Button>
          <span className="text-sm text-muted-foreground">
            {formatDeliveryCopy(
              dictionary.pageStatus ?? "Page {page} of {totalPages}",
              {
                page,
                totalPages,
              }
            )}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString())
              params.set("page", String(page + 1))
              router.push(`${pathname}?${params.toString()}`)
            }}
          >
            {dictionary.next ?? "Next"}
          </Button>
        </div>
      )}
    </div>
  )
}
