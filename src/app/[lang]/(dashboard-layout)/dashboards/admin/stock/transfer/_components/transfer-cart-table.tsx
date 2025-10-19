"use client"

import { useState } from "react"
import { ArrowRight, Minus, Plus, Trash2, X } from "lucide-react"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useTransferCart } from "./transfer-cart-provider"
import { TransferCheckoutDialog } from "./transfer-checkout-dialog"

interface TransferCartTableProps {
  warehouses: Array<{
    id: number
    name: string
    address: string
    city: string
    managerName: string
    isActive: boolean
  }>
}

export function TransferCartTable({ warehouses }: TransferCartTableProps) {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    getTotalItems,
    getTotalQuantity,
    clearCart,
  } = useTransferCart()
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(num)
  }

  const totalValue = cart.items.reduce(
    (sum, item) => sum + item.buyPrice * item.quantity,
    0
  )

  const onCheckoutSuccess = () => {
    setIsCheckoutOpen(false)
    clearCart()
  }

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Badge variant="secondary" className="mb-4">
          Cart is empty
        </Badge>
        <div className="text-lg font-medium mb-2">No items in your cart</div>
        <div className="text-muted-foreground max-w-md">
          Add products to your cart to start a transfer.
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Cart Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{getTotalItems()}</div>
              <div className="text-xs text-muted-foreground">Items</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-2xl font-bold">
                {formatNumber(getTotalQuantity())}
              </div>
              <div className="text-xs text-muted-foreground">
                Total Quantity
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <div className="text-2xl font-bold">
                {formatPrice(totalValue)}
              </div>
              <div className="text-xs text-muted-foreground">Total Value</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cart Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {getTotalItems()} items • {getTotalQuantity()} total quantity
          </div>
          <Button variant="outline" size="sm" onClick={clearCart}>
            <Trash2 className="mr-2 h-4 w-4" />
            Clear Cart
          </Button>
        </div>

        <ScrollArea className="max-h-[60vh]">
          <div className="rounded-md border">
            <table className="min-w-full bg-card">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3 text-left font-medium">Product</th>
                  <th className="p-3 text-left font-medium">Variant</th>
                  <th className="p-3 text-left font-medium">Available</th>
                  <th className="p-3 text-left font-medium">Reserved</th>
                  <th className="p-3 text-left font-medium">Quantity</th>
                  <th className="p-3 text-left font-medium">Price</th>
                  <th className="p-3 text-left font-medium">Total</th>
                  <th className="p-3 text-left font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {cart.items.map((item) => (
                  <tr
                    key={item.variantAssignmentId}
                    className="border-b hover:bg-muted/50"
                  >
                    <td className="p-3 font-medium">{item.productName}</td>
                    <td className="p-3">
                      <div className="space-y-1">
                        <div>{item.variantName}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.productCode}
                        </div>
                      </div>
                    </td>
                    <td className="p-3">
                      <Badge variant="outline">
                        {formatNumber(item.availableStock)}
                      </Badge>
                    </td>
                    <td className="p-3">
                      {item.reservedQuantity > 0 ? (
                        <Badge variant="secondary">
                          {formatNumber(item.reservedQuantity)}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateQuantity(
                              item.variantAssignmentId,
                              item.quantity - 1
                            )
                          }
                          disabled={item.quantity <= 1}
                          className="h-8 w-8 p-0"
                        >
                          <Minus className="h-3 w-3" />
                        </Button>

                        <Input
                          type="number"
                          min={1}
                          max={item.availableStock}
                          value={item.quantity}
                          onChange={(e) => {
                            const newQty = Math.max(
                              1,
                              Math.min(
                                item.availableStock,
                                parseInt(e.target.value) || 1
                              )
                            )
                            updateQuantity(item.variantAssignmentId, newQty)
                          }}
                          className="w-16 h-8 text-center text-sm"
                        />

                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            updateQuantity(
                              item.variantAssignmentId,
                              item.quantity + 1
                            )
                          }
                          disabled={item.quantity >= item.availableStock}
                          className="h-8 w-8 p-0"
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Max: {formatNumber(item.availableStock)}
                      </div>
                    </td>
                    <td className="p-3">{formatPrice(item.buyPrice)}</td>
                    <td className="p-3 font-semibold">
                      {formatPrice(item.buyPrice * item.quantity)}
                    </td>
                    <td className="p-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFromCart(item.variantAssignmentId)}
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ScrollArea>
      </div>

      {/* Cart Actions */}
      <div className="space-y-4">
        <Separator />

        <div className="flex items-center justify-between">
          <div className="text-sm">
            <div className="font-medium text-lg">
              Total: {formatPrice(totalValue)}
            </div>
            <div className="text-muted-foreground">
              {formatNumber(getTotalQuantity())} items across {getTotalItems()}{" "}
              products
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={clearCart}
            size="lg"
            className="flex-1"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Clear Cart
          </Button>

          <Button
            onClick={() => setIsCheckoutOpen(true)}
            size="lg"
            className="flex-1"
          >
            <ArrowRight className="mr-2 h-4 w-4" />
            Process Transfer
          </Button>
        </div>
      </div>

      {/* Checkout Dialog */}
      {isCheckoutOpen && (
        <TransferCheckoutDialog
          isOpen={isCheckoutOpen}
          onClose={() => setIsCheckoutOpen(false)}
          cartItems={cart.items}
          warehouses={warehouses}
          onSuccess={onCheckoutSuccess}
        />
      )}
    </div>
  )
}
