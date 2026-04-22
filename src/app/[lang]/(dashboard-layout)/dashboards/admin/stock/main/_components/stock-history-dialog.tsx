"use client"

import * as React from "react"
import { useState } from "react"
import { format } from "date-fns"
import {
  AlertTriangle,
  ExternalLink,
  History,
  Loader2,
  Package,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface StockHistoryDialogProps {
  productId: number
  isOpen: boolean
  onClose: () => void
}

interface StockMovement {
  id: string
  type: "PURCHASE" | "TRANSFER" | "SALE" | "RETURN" | "ADJUSTMENT"
  quantity: number
  notes?: string | null
  createdAt: Date
  user?: {
    firstName: string
    lastName: string
    email: string
  }
  productVariantAssignment: {
    productVariant: {
      color?: { name: string }
      size?: { name: string }
      customType?: { name: string }
    }
  }
  fromWarehouse?: {
    name: string
    city: string
  }
  toWarehouse?: {
    name: string
    city: string
  }
}

export function StockHistoryDialog({
  productId,
  isOpen,
  onClose,
}: StockHistoryDialogProps) {
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<string>("purchase")

  // Fetch stock movement history using server action
  const fetchStockHistory = React.useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const { getStockMovementHistory } = await import("../_lib/actions")

      const result = await getStockMovementHistory(productId, 100)

      if (!result.success) {
        throw new Error(result.error || "Failed to fetch stock history")
      }

      setMovements((result.data as any) || [])
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load stock history"
      )
    } finally {
      setLoading(false)
    }
  }, [productId])

  // Fetch history when dialog opens or filters change
  React.useEffect(() => {
    if (isOpen && productId) {
      fetchStockHistory()
    }
  }, [fetchStockHistory, isOpen, productId, filter])

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(Math.abs(num))
  }

  const getMovementIcon = (type: StockMovement["type"]) => {
    switch (type) {
      case "PURCHASE":
      case "RETURN":
        return <TrendingUp className="h-4 w-4 text-green-600" />
      case "SALE":
      case "TRANSFER":
        return <ExternalLink className="h-4 w-4 text-blue-600" />
      case "ADJUSTMENT":
        return <TrendingDown className="h-4 w-4 text-orange-600" />
      default:
        return <Package className="h-4 w-4 text-gray-600" />
    }
  }

  const getMovementBadge = (type: StockMovement["type"]) => {
    switch (type) {
      case "PURCHASE":
        return (
          <Badge className="bg-green-500 hover:bg-green-600">Purchase</Badge>
        )
      case "RETURN":
        return <Badge className="bg-green-500 hover:bg-green-600">Return</Badge>
      case "SALE":
        return <Badge className="bg-red-500 hover:bg-red-600">Sale</Badge>
      case "TRANSFER":
        return <Badge className="bg-blue-500 hover:bg-blue-600">Transfer</Badge>
      case "ADJUSTMENT":
        return (
          <Badge className="bg-orange-500 hover:bg-orange-600">
            Adjustment
          </Badge>
        )
      default:
        return <Badge variant="outline">Unknown</Badge>
    }
  }

  const filteredMovements = movements.filter((movement) => {
    return movement.type === filter.toUpperCase()
  })

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="min-w-6xl max-h-[95vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Stock Movement History
          </DialogTitle>
          <DialogDescription>
            Track all stock movements and changes for this product
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Filters */}
          <div className="flex gap-4">
            <div className="flex-1">
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="purchase">Purchases</SelectItem>
                  <SelectItem value="sale">Sales</SelectItem>
                  <SelectItem value="transfer">Transfers</SelectItem>
                  <SelectItem value="return">Returns</SelectItem>
                  <SelectItem value="adjustment">Adjustments</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={fetchStockHistory} variant="outline" size="sm">
              <History className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>

          <Separator />

          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4">
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <span className="ml-2 text-muted-foreground">
                    Loading stock history...
                  </span>
                </div>
              )}

              {error && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {!loading && !error && filteredMovements.length === 0 && (
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center py-6">
                      <History className="mx-auto h-12 w-12 text-muted-foreground" />
                      <h3 className="mt-4 text-lg font-semibold">
                        No movements found
                      </h3>
                      <p className="text-muted-foreground">
                        No {filter} movements found for this product.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {!loading && !error && filteredMovements.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span>Movement History</span>
                      <Badge variant="outline">
                        {filteredMovements.length} movements
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[400px] w-full">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Variant</TableHead>
                            <TableHead className="text-right">
                              Quantity
                            </TableHead>
                            <TableHead className="text-right">
                              Running Balance
                            </TableHead>
                            <TableHead>Details</TableHead>
                            <TableHead>Location</TableHead>
                            <TableHead>User</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredMovements.map((movement) => (
                            <TableRow key={movement.id}>
                              <TableCell className="font-medium">
                                <div className="flex flex-col">
                                  <span>
                                    {format(
                                      new Date(movement.createdAt),
                                      "MMM dd, yyyy"
                                    )}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {format(
                                      new Date(movement.createdAt),
                                      "HH:mm"
                                    )}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {getMovementIcon(movement.type)}
                                  {getMovementBadge(movement.type)}
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm">
                                  {[
                                    movement.productVariantAssignment
                                      ?.productVariant?.color?.name,
                                    movement.productVariantAssignment
                                      ?.productVariant?.size?.name,
                                    movement.productVariantAssignment
                                      ?.productVariant?.customType?.name,
                                  ]
                                    .filter(Boolean)
                                    .join(" / ") || "Standard"}
                                </span>
                              </TableCell>
                              <TableCell className="text-right">
                                <span
                                  className={`font-medium ${
                                    movement.quantity > 0
                                      ? "text-green-600"
                                      : "text-red-600"
                                  }`}
                                >
                                  {movement.quantity > 0 ? "+" : ""}
                                  {formatNumber(movement.quantity)}
                                </span>
                              </TableCell>
                              <TableCell className="text-right">
                                <span className="font-medium text-muted-foreground">
                                  N/A
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className="max-w-xs">
                                  <p className="text-sm font-medium">
                                    {movement.type}
                                  </p>
                                  {movement.notes && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                      {movement.notes}
                                    </p>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm">
                                  {movement.fromWarehouse?.name ||
                                    movement.toWarehouse?.name ||
                                    "Main Warehouse"}
                                </span>
                              </TableCell>
                              <TableCell>
                                <span className="text-sm text-muted-foreground">
                                  {movement.user
                                    ? `${movement.user.firstName} ${movement.user.lastName}`
                                    : "System"}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}
