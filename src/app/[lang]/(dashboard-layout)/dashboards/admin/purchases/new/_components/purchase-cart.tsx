"use client"

import * as React from "react"
import Image from "next/image"
import {
  FileText,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Scan,
  ShoppingCart,
  Trash2,
  User,
} from "lucide-react"

import type { PurchaseCart, ScannedItem } from "../types"

import { formatCurrency } from "@/lib/utils"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"

interface PurchaseCartProps {
  cart: PurchaseCart
  onUpdateQuantity: (itemId: string, quantity: number) => void
  onRemoveItem: (itemId: string) => void
  onClearCart: () => void
  onProcessPurchase: (notes?: string) => void
  isProcessing: boolean
  notes: string
  onNotesChange: (notes: string) => void
}

export function PurchaseCartComponent({
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onProcessPurchase,
  isProcessing,
  notes,
  onNotesChange,
}: PurchaseCartProps) {
  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) {
      onRemoveItem(itemId)
    } else {
      onUpdateQuantity(itemId, newQuantity)
    }
  }

  const incrementQuantity = (itemId: string, currentQuantity: number) => {
    const newQuantity = Math.min(currentQuantity + 1, 10000)
    onUpdateQuantity(itemId, newQuantity)
  }

  const decrementQuantity = (itemId: string, currentQuantity: number) => {
    if (currentQuantity <= 1) {
      onRemoveItem(itemId)
    } else {
      onUpdateQuantity(itemId, currentQuantity - 1)
    }
  }

  // Group items by provider for better organization
  const itemsByProvider = React.useMemo(() => {
    const groups: Record<string, ScannedItem[]> = {}
    cart.items.forEach((item) => {
      if (!groups[item.provider]) {
        groups[item.provider] = []
      }
      groups[item.provider].push(item)
    })
    return groups
  }, [cart.items])

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const getMethodIcon = (method: "SCANNER" | "MANUAL") => {
    return method === "SCANNER" ? (
      <Scan className="h-3 w-3" />
    ) : (
      <User className="h-3 w-3" />
    )
  }

  const getMethodColor = (method: "SCANNER" | "MANUAL") => {
    return method === "SCANNER" ? "default" : "secondary"
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Purchase Cart
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{cart.totalItems} item(s)</Badge>
            <Badge variant="default">{formatPrice(cart.totalValue)}</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col space-y-4">
        {cart.items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
            <Package className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Cart is empty</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Scan QR codes or manually add products to get started
            </p>
          </div>
        ) : (
          <>
            {/* Cart Items */}
            <ScrollArea className="flex-1">
              <div className="space-y-4">
                {Object.entries(itemsByProvider).map(([provider, items]) => (
                  <div key={provider} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium text-sm">{provider}</span>
                      <Badge variant="outline" className="text-xs">
                        {items.length} item(s)
                      </Badge>
                    </div>

                    <div className="border rounded-lg">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-12"></TableHead>
                            <TableHead>Product</TableHead>
                            <TableHead className="w-20">Method</TableHead>
                            <TableHead className="w-24">Price</TableHead>
                            <TableHead className="w-32">Quantity</TableHead>
                            <TableHead className="w-24">Total</TableHead>
                            <TableHead className="w-12"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>
                                {item.imageUrl && (
                                  <Image
                                    src={item.imageUrl}
                                    alt={item.productName}
                                    width={40}
                                    height={40}
                                    className="rounded object-cover"
                                  />
                                )}
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p className="font-medium text-sm">
                                    {item.productName}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {item.variantDetails}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    Code: {item.productCode}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={getMethodColor(item.addMethod)}
                                  className="text-xs flex items-center gap-1"
                                >
                                  {getMethodIcon(item.addMethod)}
                                  {item.addMethod}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <span className="font-medium">
                                  {formatPrice(item.buyPrice)}
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() =>
                                      decrementQuantity(item.id, item.quantity)
                                    }
                                    disabled={isProcessing}
                                  >
                                    <Minus className="h-3 w-3" />
                                  </Button>
                                  <Input
                                    type="number"
                                    value={item.quantity}
                                    onChange={(e) => {
                                      const qty = parseInt(e.target.value) || 1
                                      handleQuantityChange(item.id, qty)
                                    }}
                                    className="w-16 h-8 text-center"
                                    min="1"
                                    max="10000"
                                    disabled={isProcessing}
                                  />
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() =>
                                      incrementQuantity(item.id, item.quantity)
                                    }
                                    disabled={isProcessing}
                                  >
                                    <Plus className="h-3 w-3" />
                                  </Button>
                                </div>
                              </TableCell>
                              <TableCell>
                                <span className="font-medium">
                                  {formatPrice(item.buyPrice * item.quantity)}
                                </span>
                              </TableCell>
                              <TableCell>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  onClick={() => onRemoveItem(item.id)}
                                  disabled={isProcessing}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <Separator />

            {/* Cart Summary */}
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">
                  Total Items:
                </span>
                <Badge variant="outline">{cart.totalItems}</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">
                  Providers:
                </span>
                <Badge variant="outline">{cart.providers.length}</Badge>
              </div>
              <div className="flex justify-between items-center text-lg font-semibold">
                <span>Total Value:</span>
                <span>{formatPrice(cart.totalValue)}</span>
              </div>
            </div>

            <Separator />

            {/* Purchase Notes */}
            <div className="space-y-2">
              <Label
                htmlFor="purchase-notes"
                className="flex items-center gap-2"
              >
                <FileText className="h-4 w-4" />
                Purchase Notes (Optional)
              </Label>
              <Textarea
                id="purchase-notes"
                placeholder="Add notes about this purchase batch..."
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                rows={3}
                className="resize-none"
                disabled={isProcessing}
              />
            </div>

            <Separator />

            {/* Action Buttons */}
            <div className="flex gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={isProcessing}
                  >
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Clear Cart
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Clear Cart</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to clear all items from the cart?
                      This action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={onClearCart}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Clear Cart
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Button
                className="flex-1"
                onClick={() => onProcessPurchase(notes)}
                disabled={isProcessing}
              >
                {isProcessing
                  ? "Processing..."
                  : `Purchase ${cart.totalItems} Items`}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
