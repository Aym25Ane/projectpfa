"use client"

import * as React from "react"
import { useState, useEffect, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { getAdminWithdrawals } from "../_lib/actions"
import {
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Banknote,
  Search,
  Ban,
} from "lucide-react"
import { toast } from "sonner"

import { formatPrice } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface Withdrawal {
  id: string
  withdrawalNumber: string
  status: string
  requestedAmount: number
  approvedAmount: number | null
  orderCount: number
  requestedAt: Date
  seller: {
    id: string
    firstName: string | null
    lastName: string | null
    storeName: string | null
    phone: string | null
  }
  _count: {
    benefits: number
  }
}

const statusConfig: Record<
  string,
  {
    label: string
    variant: "default" | "secondary" | "destructive" | "outline"
    icon: React.ElementType
  }
> = {
  PENDING: { label: "Pending", variant: "secondary", icon: Clock },
  REVIEWING: { label: "Reviewing", variant: "secondary", icon: Search },
  APPROVED: { label: "Approved", variant: "default", icon: CheckCircle2 },
  PROCESSING: { label: "Processing", variant: "default", icon: Loader2 },
  PAID: { label: "Paid", variant: "default", icon: Banknote },
  REJECTED: { label: "Rejected", variant: "destructive", icon: XCircle },
  CANCELLED: { label: "Cancelled", variant: "outline", icon: Ban },
}

export function AdminWithdrawalsTable() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLoading, setIsLoading] = useState(true)
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([])
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({})
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(
    searchParams.get("status") || "pending"
  )
  const limit = 20

  const fetchWithdrawals = useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await getAdminWithdrawals({
        page,
        limit,
        status: status === "all" ? undefined : status,
        search: search || undefined,
      })

      if (result.success && result.data) {
        setWithdrawals(result.data.withdrawals)
        setTotalPages(result.data.pagination.totalPages)
        setStatusCounts(result.data.statusCounts)
      }
    } catch (error) {
      console.error("Failed to fetch withdrawals:", error)
      toast.error("Failed to load withdrawals")
    } finally {
      setIsLoading(false)
    }
  }, [page, status, search])

  useEffect(() => {
    fetchWithdrawals()
  }, [fetchWithdrawals])

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus)
    setPage(1)
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchWithdrawals()
  }

  const handleViewDetails = (id: string) => {
    router.push(`/dashboards/admin/withdrawals/${id}`)
  }

  const getSellerName = (seller: Withdrawal["seller"]) => {
    if (seller.storeName) return seller.storeName
    if (seller.firstName || seller.lastName) {
      return `${seller.firstName || ""} ${seller.lastName || ""}`.trim()
    }
    return seller.phone || "Unknown"
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Withdrawal Requests</CardTitle>
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              placeholder="Search by number or seller..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64"
            />
            <Button type="submit" variant="secondary" size="icon">
              <Search className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </CardHeader>
      <CardContent>
        {/* Status tabs */}
        <Tabs value={status} onValueChange={handleStatusChange} className="mb-4">
          <TabsList>
            <TabsTrigger value="all">
              All
            </TabsTrigger>
            <TabsTrigger value="pending">
              Pending
              {statusCounts.pending > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {statusCounts.pending}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="reviewing">
              Reviewing
              {statusCounts.reviewing > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {statusCounts.reviewing}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="approved">
              Approved
              {statusCounts.approved > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {statusCounts.approved}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="paid">Paid</TabsTrigger>
            <TabsTrigger value="rejected">Rejected</TabsTrigger>
          </TabsList>
        </Tabs>

        {isLoading && withdrawals.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12">
            <Banknote className="h-12 w-12 text-muted-foreground" />
            <div className="text-center">
              <h3 className="text-lg font-semibold">No Withdrawals</h3>
              <p className="text-muted-foreground">
                No withdrawal requests found for this filter.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Request #</TableHead>
                    <TableHead>Seller</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Orders</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawals.map((withdrawal) => {
                    const config =
                      statusConfig[withdrawal.status] || statusConfig.PENDING
                    const StatusIcon = config.icon

                    return (
                      <TableRow key={withdrawal.id}>
                        <TableCell className="font-medium">
                          {withdrawal.withdrawalNumber}
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {getSellerName(withdrawal.seller)}
                            </p>
                            {withdrawal.seller.phone && (
                              <p className="text-xs text-muted-foreground">
                                {withdrawal.seller.phone}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={config.variant} className="gap-1">
                            <StatusIcon className="h-3 w-3" />
                            {config.label}
                          </Badge>
                        </TableCell>
                        <TableCell>{withdrawal.orderCount}</TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {formatPrice(withdrawal.requestedAmount)}
                            </p>
                            {withdrawal.approvedAmount !== null &&
                              withdrawal.approvedAmount !==
                                withdrawal.requestedAmount && (
                                <p className="text-xs text-green-600">
                                  Approved:{" "}
                                  {formatPrice(withdrawal.approvedAmount)}
                                </p>
                              )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {new Date(
                            withdrawal.requestedAt
                          ).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleViewDetails(withdrawal.id)}
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1 || isLoading}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === totalPages || isLoading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
