"use client"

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

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { useTransferCart } from "./transfer-cart-provider"

interface TransferLiveCartProps {
  onCheckout: () => void
}

export function TransferLiveCart({ onCheckout }: TransferLiveCartProps) {
  const {
    cart,
    updateQuantity,
    removeFromCart,
    clearCart,
    getTotalItems,
    getTotalQuantity,
  } = useTransferCart()

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) =>
    new Intl.NumberFormat("en-US").format(num)

  const totalValue = cart.items.reduce(
    (sum, item) => sum + item.buyPrice * item.quantity,
    0
  )

  if (cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <ShoppingCart className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-sm font-medium text-muted-foreground mb-1">
          Cart is empty
        </p>
        <p className="text-xs text-muted-foreground/70">
          Scan barcodes or add products to begin
        </p>
      </div>
    )
  }

  // Items are already ordered by most recent scan (addToCartFromScan puts them at top)
  return (
    <div className="flex h-full flex-col">
      {/* ── Summary bar ── */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="rounded-lg border bg-card p-2 text-center">
          <div className="text-lg font-bold tabular-nums">
            {getTotalItems()}
          </div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
            Items
          </div>
        </div>
        <div className="rounded-lg border bg-card p-2 text-center">
          <div className="text-lg font-bold tabular-nums">
            {formatNumber(getTotalQuantity())}
          </div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
            Qty
          </div>
        </div>
        <div className="rounded-lg border bg-card p-2 text-center">
          <div className="text-sm font-bold tabular-nums">
            {formatPrice(totalValue)}
          </div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
            Value
          </div>
        </div>
      </div>

      {/* ── Cart items list ── */}
      <ScrollArea className="flex-1 -mx-1 px-1">
        <div className="space-y-2">
          {cart.items.map((item, index) => {
            // Highlight the most recently scanned (first item in the list)
            const isLatest = index === 0

            return (
              <Card
                key={item.variantAssignmentId}
                className={`transition-all duration-300 ${
                  isLatest
                    ? "ring-2 ring-primary/30 bg-primary/[0.03] shadow-sm"
                    : "hover:bg-muted/30"
                }`}
              >
                <CardContent className="p-3">
                  <div className="flex items-start gap-2.5">
                    {/* Image */}
                    <div className="relative h-10 w-10 overflow-hidden rounded-md bg-gray-100 flex-shrink-0">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.productName}
                          fill
                          className="object-cover"
                          sizes="40px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Package2 className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                      {isLatest && (
                        <div className="absolute inset-0 ring-2 ring-primary/30 rounded-md" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate leading-tight">
                            {item.productName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {item.productCode} • {item.variantName}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            removeFromCart(item.variantAssignmentId)
                          }
                          className="h-6 w-6 text-muted-foreground hover:text-destructive flex-shrink-0"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>

                      {/* Quantity row */}
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() =>
                              updateQuantity(
                                item.variantAssignmentId,
                                item.quantity - 1
                              )
                            }
                            disabled={item.quantity <= 1}
                            className="h-6 w-6"
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            max={item.availableStock}
                            value={item.quantity}
                            onChange={(e) => {
                              const val = Math.max(
                                1,
                                Math.min(
                                  item.availableStock,
                                  parseInt(e.target.value) || 1
                                )
                              )
                              updateQuantity(item.variantAssignmentId, val)
                            }}
                            className="h-6 w-12 text-center text-xs px-1"
                          />
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() =>
                              updateQuantity(
                                item.variantAssignmentId,
                                item.quantity + 1
                              )
                            }
                            disabled={item.quantity >= item.availableStock}
                            className="h-6 w-6"
                          >
                            <Plus className="h-3 w-3" />
                          </Button>

                          <span className="text-[10px] text-muted-foreground ml-1">
                            / {formatNumber(item.availableStock)}
                          </span>
                        </div>

                        <span className="text-xs font-semibold tabular-nums">
                          {formatPrice(item.buyPrice * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollArea>

      {/* ── Actions ── */}
      <div className="pt-3 mt-auto space-y-2">
        <Separator />
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {formatNumber(getTotalQuantity())} units • {getTotalItems()}{" "}
            products
          </span>
          <span className="font-semibold">{formatPrice(totalValue)}</span>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={clearCart}
            className="flex-1"
          >
            <Trash2 className="h-3.5 w-3.5 mr-1.5" />
            Clear
          </Button>
          <Button size="sm" onClick={onCheckout} className="flex-1">
            <ArrowRight className="h-3.5 w-3.5 mr-1.5" />
            Transfer
          </Button>
        </div>
      </div>
    </div>
  )
}
