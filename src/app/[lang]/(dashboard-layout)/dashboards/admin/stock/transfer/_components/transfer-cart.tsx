"use client"

import { useState } from "react"
import Image from "next/image"
import {
  ArrowRight,
  Minus,
  Package2,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { useTransferCart } from "./transfer-cart-provider"
import { TransferCheckoutDialog } from "./transfer-checkout-dialog"

interface TransferCartProps {
  warehouses: Array<{
    id: number
    name: string
    address: string
    city: string
    managerName: string
    isActive: boolean
  }>
}

export function TransferCart({ warehouses }: TransferCartProps) {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    clearCart,
    getTotalItems,
    getTotalQuantity,
  } = useTransferCart()

  const [isSheetOpen, setIsSheetOpen] = useState(false)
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
    setIsSheetOpen(false)
    clearCart()
  }

  return (
    <>
      {/* Cart Trigger Button */}
      <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="relative">
            <ShoppingCart className="mr-2 h-4 w-4" />
            Transfer Cart
            {getTotalItems() > 0 && (
              <Badge
                variant="destructive"
                className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
              >
                {getTotalItems()}
              </Badge>
            )}
          </Button>
        </SheetTrigger>

        <SheetContent className="w-full sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Transfer Cart ({getTotalItems()})
            </SheetTitle>
            <SheetDescription>
              Review and manage items for transfer to warehouse
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 flex h-full flex-col">
            {cart.items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
                <div className="text-lg font-medium mb-2">
                  Your cart is empty
                </div>
                <div className="text-muted-foreground">
                  Add products to your cart to start a transfer
                </div>
              </div>
            ) : (
              <>
                {/* Cart Summary */}
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold">
                          {getTotalItems()}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Items
                        </div>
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
                          Quantity
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="pt-4">
                      <div className="text-center">
                        <div className="text-xl font-bold">
                          {formatPrice(totalValue)}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Value
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Cart Items */}
                <ScrollArea className="flex-1">
                  <div className="space-y-3">
                    {cart.items.map((item) => (
                      <Card key={item.variantAssignmentId}>
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            {/* Product Image */}
                            <div className="relative h-12 w-12 overflow-hidden rounded-lg bg-gray-100 flex-shrink-0">
                              {item.image ? (
                                <Image
                                  src={item.image}
                                  alt={item.productName}
                                  fill
                                  className="object-cover"
                                  sizes="48px"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center">
                                  <Package2 className="h-4 w-4 text-muted-foreground" />
                                </div>
                              )}
                            </div>

                            {/* Item Details */}
                            <div className="flex-1 space-y-1">
                              <div className="font-medium text-sm line-clamp-1">
                                {item.productName}
                              </div>

                              <div className="text-xs text-muted-foreground">
                                {item.productCode} • {item.variantName}
                              </div>

                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {formatNumber(item.availableStock)} available
                                </Badge>
                                {item.reservedQuantity > 0 && (
                                  <Badge
                                    variant="secondary"
                                    className="text-xs"
                                  >
                                    {formatNumber(item.reservedQuantity)}{" "}
                                    reserved
                                  </Badge>
                                )}
                              </div>

                              <div className="text-sm font-medium">
                                {formatPrice(item.buyPrice)} × {item.quantity} ={" "}
                                {formatPrice(item.buyPrice * item.quantity)}
                              </div>
                            </div>

                            {/* Remove Button */}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                removeFromCart(item.variantAssignmentId)
                              }
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>

                          {/* Quantity Controls */}
                          <div className="flex items-center justify-between mt-3">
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
                                min="1"
                                max={item.availableStock}
                                value={item.quantity}
                                onChange={(e) => {
                                  const newQuantity = Math.max(
                                    1,
                                    Math.min(
                                      item.availableStock,
                                      parseInt(e.target.value) || 1
                                    )
                                  )
                                  updateQuantity(
                                    item.variantAssignmentId,
                                    newQuantity
                                  )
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

                            <div className="text-xs text-muted-foreground">
                              Max: {formatNumber(item.availableStock)}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>

                {/* Cart Actions */}
                <div className="space-y-3 pt-4">
                  <Separator />

                  <div className="flex items-center justify-between">
                    <div className="text-sm">
                      <div className="font-medium">
                        Total: {formatPrice(totalValue)}
                      </div>
                      <div className="text-muted-foreground">
                        {formatNumber(getTotalQuantity())} items across{" "}
                        {getTotalItems()} products
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={clearCart}
                      className="flex-1"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Clear Cart
                    </Button>

                    <Button
                      onClick={() => setIsCheckoutOpen(true)}
                      className="flex-1"
                    >
                      <ArrowRight className="mr-2 h-4 w-4" />
                      Transfer
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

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
    </>
  )
}
