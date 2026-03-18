"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { toast } from "sonner"
import { AlertTriangle, Loader2, RefreshCw, Search } from "lucide-react"

import type { LocaleType } from "@/types"

import { formatPrice } from "@/lib/format"
import { ensureLocalizedPathname } from "@/lib/i18n"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  getPendingDeliveryFeeMismatches,
  syncDeliveryFeeMismatch,
} from "../_lib/actions"

type Mismatch = {
  id: string
  benefitAmount: number
  deliveryFee: number
  withdrawalStatus: "AVAILABLE" | "REQUESTED" | "APPROVED"
  withdrawalId: string | null
  order: {
    id: number
    orderNumber: string
    deliveryFeeAmount: number
    createdAt: Date | string
  }
  seller: {
    id: string
    firstName: string | null
    lastName: string | null
    storeName: string | null
    phone: string | null
  }
  withdrawal: {
    id: string
    withdrawalNumber: string
    status: string
  } | null
}

type MismatchData = {
  mismatches: Mismatch[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  statusCounts: Record<"AVAILABLE" | "REQUESTED" | "APPROVED", number>
}

const LIMIT = 10

function getSellerName(mismatch: Mismatch) {
  return (
    mismatch.seller.storeName ||
    `${mismatch.seller.firstName || ""} ${mismatch.seller.lastName || ""}`.trim() ||
    mismatch.seller.phone ||
    "Unknown"
  )
}

export function DeliveryFeeMismatchesPanel() {
  const params = useParams()
  const locale = params.lang as LocaleType

  const [isLoading, setIsLoading] = React.useState(true)
  const [isSyncingId, setIsSyncingId] = React.useState<string | null>(null)
  const [isOpen, setIsOpen] = React.useState(false)
  const [searchInput, setSearchInput] = React.useState("")
  const [search, setSearch] = React.useState("")
  const [page, setPage] = React.useState(1)
  const [data, setData] = React.useState<MismatchData | null>(null)

  const fetchData = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await getPendingDeliveryFeeMismatches({
        page,
        limit: LIMIT,
        search: search || undefined,
      })

      if (!result.success || !result.data) {
        toast.error(result.error || "Failed to load fee mismatches")
        return
      }

      setData(result.data as MismatchData)
    } catch (_error) {
      toast.error("Failed to load fee mismatches")
    } finally {
      setIsLoading(false)
    }
  }, [page, search])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  const handleSync = async (benefitId: string) => {
    setIsSyncingId(benefitId)
    try {
      const result = await syncDeliveryFeeMismatch({ benefitId })
      if (!result.success) {
        toast.error(result.error || "Failed to sync mismatch")
        return
      }

      if (!result.data?.updated) {
        toast.info("Already aligned")
      } else {
        toast.success("Synchronized to order snapshot")
      }

      await fetchData()
    } catch (_error) {
      toast.error("Failed to sync mismatch")
    } finally {
      setIsSyncingId(null)
    }
  }

  if (isLoading && !data) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Delivery Fee Consistency</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (!data || data.pagination.total === 0) {
    return (
      <Card className="border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-950/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Delivery Fee Consistency</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          No actionable mismatches found for non-withdrawn benefits.
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="gap-3 pb-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Delivery Fee Consistency
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {data.pagination.total} actionable mismatches (non-withdrawn
                only)
              </p>
            </div>
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm">
                {isOpen ? "Hide details" : "Show details"}
              </Button>
            </CollapsibleTrigger>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="secondary">Total: {data.pagination.total}</Badge>
            <Badge variant="outline">
              Available: {data.statusCounts.AVAILABLE || 0}
            </Badge>
            <Badge variant="outline">
              Requested: {data.statusCounts.REQUESTED || 0}
            </Badge>
            <Badge variant="outline">
              Approved: {data.statusCounts.APPROVED || 0}
            </Badge>
          </div>
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="space-y-3 pt-0">
            <form
              onSubmit={handleSearch}
              className="flex w-full gap-2 sm:w-auto"
            >
              <Input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search order or seller..."
                className="w-full sm:w-64"
              />
              <Button type="submit" variant="secondary" size="icon">
                <Search className="h-4 w-4" />
              </Button>
            </form>

            <div className="overflow-x-auto rounded-md border bg-background">
              <Table className="min-w-[980px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Seller</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Order Snapshot</TableHead>
                    <TableHead>Benefit Fee</TableHead>
                    <TableHead>Delta</TableHead>
                    <TableHead>Linked Withdrawal</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.mismatches.map((mismatch) => {
                    const delta =
                      mismatch.order.deliveryFeeAmount - mismatch.deliveryFee
                    return (
                      <TableRow key={mismatch.id}>
                        <TableCell>
                          <Link
                            href={ensureLocalizedPathname(
                              `/dashboards/admin/orders/${mismatch.order.id}`,
                              locale
                            )}
                            className="font-medium text-primary hover:underline"
                          >
                            {mismatch.order.orderNumber}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {new Date(
                              mismatch.order.createdAt
                            ).toLocaleDateString()}
                          </p>
                        </TableCell>
                        <TableCell>{getSellerName(mismatch)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {mismatch.withdrawalStatus}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {formatPrice(mismatch.order.deliveryFeeAmount)}
                        </TableCell>
                        <TableCell>
                          {formatPrice(mismatch.deliveryFee)}
                        </TableCell>
                        <TableCell
                          className={
                            delta === 0
                              ? ""
                              : delta > 0
                                ? "text-green-600"
                                : "text-red-600"
                          }
                        >
                          {delta > 0 ? "+" : ""}
                          {formatPrice(delta)}
                        </TableCell>
                        <TableCell>
                          {mismatch.withdrawal ? (
                            <Link
                              href={ensureLocalizedPathname(
                                `/dashboards/admin/withdrawals/${mismatch.withdrawal.id}`,
                                locale
                              )}
                              className="text-primary hover:underline"
                            >
                              {mismatch.withdrawal.withdrawalNumber}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isSyncingId === mismatch.id}
                            onClick={() => handleSync(mismatch.id)}
                          >
                            {isSyncingId === mismatch.id ? (
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <RefreshCw className="mr-2 h-4 w-4" />
                            )}
                            Sync
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Page {data.pagination.page} of {data.pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || isLoading}
                    onClick={() => setPage((prev) => prev - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.pagination.totalPages || isLoading}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  )
}
