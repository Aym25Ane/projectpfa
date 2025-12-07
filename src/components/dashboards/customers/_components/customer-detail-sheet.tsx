"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  Calendar,
  CheckCircle,
  Clock,
  CreditCard,
  Gift,
  Phone,
  Power,
  ShoppingCart,
  Star,
  TrendingUp,
  User,
} from "lucide-react"

import type {
  CustomerDetailData,
  CustomerTableContext,
  CustomerTableData,
} from "../_lib/types"

import { formatCurrency, formatDate, formatRelativeDate } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toggleLoyaltyCard } from "../_lib/actions"
import { getCustomerDetail } from "../_lib/queries"

interface CustomerDetailSheetProps {
  customer: CustomerTableData | null
  context: CustomerTableContext
  warehouseId?: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CustomerDetailSheet({
  customer,
  context,
  warehouseId,
  open,
  onOpenChange,
}: CustomerDetailSheetProps) {
  const [detail, setDetail] = React.useState<CustomerDetailData | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)

  // Fetch full customer details when sheet opens
  React.useEffect(() => {
    if (open && customer) {
      setIsLoading(true)
      getCustomerDetail(customer.id, context, warehouseId)
        .then(setDetail)
        .finally(() => setIsLoading(false))
    } else {
      setDetail(null)
    }
  }, [open, customer, context, warehouseId])

  if (!customer) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[500px] sm:w-[600px] sm:max-w-none p-0">
        <SheetHeader className="p-6 pb-4 border-b">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <User className="h-7 w-7 text-muted-foreground" />
            </div>
            <div className="flex-1 space-y-1">
              <SheetTitle className="text-xl">
                {customer.name || "Unknown Customer"}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                {customer.phone}
              </SheetDescription>
              <div className="flex items-center gap-2 pt-1">
                {customer.isBlacklisted ? (
                  <Badge
                    variant="destructive"
                    className="bg-red-100 text-red-800"
                  >
                    <Ban className="mr-1 h-3 w-3" />
                    Blacklisted
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="bg-green-100 text-green-800"
                  >
                    <CheckCircle className="mr-1 h-3 w-3" />
                    Active
                  </Badge>
                )}
                {customer.loyaltyCard && (
                  <Badge
                    variant="outline"
                    className="bg-purple-50 text-purple-800 border-purple-200"
                  >
                    <Star className="mr-1 h-3 w-3 fill-yellow-400 text-yellow-400" />
                    {customer.stats.loyaltyPoints.toLocaleString()} pts
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="h-[calc(100vh-180px)]">
          <div className="p-6 space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-blue-500" />
                    <span className="text-2xl font-bold">
                      {customer.stats.totalOrders}
                    </span>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    POS Sales
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-green-500" />
                    <span className="text-2xl font-bold">
                      {customer.stats.totalPOSSales}
                    </span>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Total Spent
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-emerald-500" />
                    <span className="text-2xl font-bold text-emerald-600">
                      {formatCurrency(customer.stats.totalSpent)}
                    </span>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Member Since
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-orange-500" />
                    <span className="text-lg font-medium">
                      {formatRelativeDate(customer.createdAt)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Blacklist Info */}
            {customer.isBlacklisted && customer.blacklistReason && (
              <Card className="border-red-200 bg-red-50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-red-800 flex items-center gap-2">
                    <Ban className="h-4 w-4" />
                    Blacklist Reason
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-red-700">
                    {customer.blacklistReason}
                  </p>
                </CardContent>
              </Card>
            )}

            <Separator />

            {/* Tabs for History */}
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            ) : detail ? (
              <Tabs defaultValue="orders" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="orders" className="gap-2">
                    <ShoppingCart className="h-4 w-4" />
                    Orders ({detail.orders.length})
                  </TabsTrigger>
                  <TabsTrigger value="pos" className="gap-2">
                    <CreditCard className="h-4 w-4" />
                    POS ({detail.posSales.length})
                  </TabsTrigger>
                  <TabsTrigger value="loyalty" className="gap-2">
                    <Gift className="h-4 w-4" />
                    Loyalty
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="orders" className="mt-4 space-y-3">
                  {detail.orders.length === 0 ? (
                    <EmptyState icon={ShoppingCart} message="No orders yet" />
                  ) : (
                    detail.orders.map((order) => (
                      <Card key={order.id}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{order.orderNumber}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatDate(order.createdAt)}
                              </p>
                            </div>
                            <div className="text-right">
                              <Badge variant="outline">{order.status}</Badge>
                              <p className="text-sm font-medium mt-1">
                                {formatCurrency(order.totalPrice)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="pos" className="mt-4 space-y-3">
                  {detail.posSales.length === 0 ? (
                    <EmptyState icon={CreditCard} message="No POS sales yet" />
                  ) : (
                    detail.posSales.map((sale) => (
                      <Card key={sale.id}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{sale.saleNumber}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="outline" className="text-xs">
                                  {sale.paymentMethod.replace("_", " ")}
                                </Badge>
                                <span className="text-sm text-muted-foreground">
                                  {formatDate(sale.createdAt)}
                                </span>
                              </div>
                            </div>
                            <div className="text-right">
                              <Badge
                                variant={
                                  sale.status === "COMPLETED"
                                    ? "default"
                                    : "destructive"
                                }
                                className={
                                  sale.status === "COMPLETED"
                                    ? "bg-green-100 text-green-800"
                                    : ""
                                }
                              >
                                {sale.status}
                              </Badge>
                              <p className="text-sm font-medium mt-1">
                                {formatCurrency(sale.totalAmount)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="loyalty" className="mt-4 space-y-4">
                  {!detail.loyaltyCard ? (
                    <EmptyState icon={Gift} message="No loyalty card" />
                  ) : (
                    <>
                      {/* Loyalty Card Active Toggle */}
                      <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/30">
                        <div className="flex items-center gap-3">
                          <Power
                            className={`h-5 w-5 ${detail.loyaltyCard.isActive ? "text-green-500" : "text-muted-foreground"}`}
                          />
                          <div>
                            <p className="font-medium">Card Status</p>
                            <p className="text-sm text-muted-foreground">
                              {detail.loyaltyCard.isActive
                                ? "Active - Customer can earn and redeem points"
                                : "Inactive - Points earning/redemption disabled"}
                            </p>
                          </div>
                        </div>
                        <Switch
                          checked={detail.loyaltyCard.isActive}
                          onCheckedChange={async (checked) => {
                            const result = await toggleLoyaltyCard({
                              customerId: customer.id,
                              isActive: checked,
                            })
                            if (result.error) {
                              toast.error(result.error)
                            } else {
                              toast.success(result.success)
                              // Refresh the detail data
                              const updated = await getCustomerDetail(
                                customer.id,
                                context,
                                warehouseId
                              )
                              setDetail(updated)
                            }
                          }}
                        />
                      </div>

                      {/* Loyalty Card Info */}
                      <Card
                        className={`bg-gradient-to-br ${detail.loyaltyCard.isActive ? "from-purple-500 to-purple-700" : "from-gray-400 to-gray-600"} text-white`}
                      >
                        <CardContent className="p-6">
                          <div className="flex items-center justify-between mb-4">
                            <Star
                              className={`h-8 w-8 ${detail.loyaltyCard.isActive ? "fill-yellow-300 text-yellow-300" : "fill-gray-300 text-gray-300"}`}
                            />
                            <div className="flex items-center gap-2">
                              {!detail.loyaltyCard.isActive && (
                                <Badge
                                  variant="secondary"
                                  className="bg-white/20 text-white"
                                >
                                  Inactive
                                </Badge>
                              )}
                              <span className="text-sm opacity-80">
                                {detail.loyaltyCard.cardNumber}
                              </span>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm opacity-80">
                              Current Balance
                            </p>
                            <p className="text-3xl font-bold">
                              {detail.loyaltyCard.currentBalance.toLocaleString()}{" "}
                              pts
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-white/20">
                            <div>
                              <p className="text-xs opacity-80">Total Earned</p>
                              <p className="font-medium">
                                {detail.loyaltyCard.totalEarned.toLocaleString()}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs opacity-80">
                                Total Redeemed
                              </p>
                              <p className="font-medium">
                                {detail.loyaltyCard.totalRedeemed.toLocaleString()}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Transaction History */}
                      <div>
                        <h4 className="font-medium mb-3 flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          Recent Transactions
                        </h4>
                        {detail.loyaltyTransactions.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No transactions yet
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {detail.loyaltyTransactions.map((tx) => (
                              <div
                                key={tx.id}
                                className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                              >
                                <div className="flex items-center gap-3">
                                  {tx.points > 0 ? (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100">
                                      <ArrowUpRight className="h-4 w-4 text-green-600" />
                                    </div>
                                  ) : (
                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100">
                                      <ArrowDownRight className="h-4 w-4 text-red-600" />
                                    </div>
                                  )}
                                  <div>
                                    <p className="text-sm font-medium">
                                      {tx.type.replace(/_/g, " ")}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      {tx.description ||
                                        formatDate(tx.createdAt)}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`font-medium ${
                                    tx.points > 0
                                      ? "text-green-600"
                                      : "text-red-600"
                                  }`}
                                >
                                  {tx.points > 0 ? "+" : ""}
                                  {tx.points}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </TabsContent>
              </Tabs>
            ) : null}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}

function EmptyState({
  icon: Icon,
  message,
}: {
  icon: React.ElementType
  message: string
}) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted mb-3">
        <Icon className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}
