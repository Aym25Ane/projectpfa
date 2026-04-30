"use client"

import * as React from "react"
import {
  Expand,
  FileText,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Scan,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
} from "lucide-react"

import type { PurchaseCart, ScannedItem } from "../types"
import type { AdminDashboardDictionary } from "@/types"

import { cn, formatCurrency } from "@/lib/utils"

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
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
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
  dictionary: AdminDashboardDictionary["purchases"]["new"]["cart"]
}

// Reusable cart item component
function CartItem({
  item,
  index,
  isProcessing,
  onIncrement,
  onDecrement,
  onRemove,
  formatPrice,
  dictionary,
  compact = false,
}: {
  item: ScannedItem
  index: number
  isProcessing: boolean
  onIncrement: () => void
  onDecrement: () => void
  onRemove: () => void
  formatPrice: (amount: number) => string
  dictionary: AdminDashboardDictionary["purchases"]["new"]["cart"]["item"]
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        "group relative rounded-lg border bg-card p-3 transition-colors hover:bg-accent/50",
        index === 0 && "ring-2 ring-primary/20"
      )}
    >
      {/* Item Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p
              className={cn(
                "font-medium truncate",
                compact ? "text-sm" : "text-base"
              )}
            >
              {item.productName}
            </p>
            <Badge
              variant={item.addMethod === "SCANNER" ? "default" : "secondary"}
              className="text-[10px] h-4 px-1.5 shrink-0"
            >
              {item.addMethod === "SCANNER" ? (
                <Scan className="h-2.5 w-2.5" />
              ) : (
                <User className="h-2.5 w-2.5" />
              )}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {item.variantDetails} • {item.productCode}
          </p>
          <p className="text-xs text-muted-foreground">{item.provider}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "h-6 w-6 text-muted-foreground hover:text-destructive transition-opacity shrink-0",
            compact ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          )}
          onClick={onRemove}
          disabled={isProcessing}
        >
          <Trash2 className="h-3 w-3" />
        </Button>
      </div>

      {/* Item Footer: Price & Quantity */}
      <div className="flex items-center justify-between">
        <div className="text-xs">
          <span className="text-muted-foreground">{dictionary.unit}: </span>
          <span className="font-medium">{formatPrice(item.buyPrice)}</span>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            onClick={onDecrement}
            disabled={isProcessing}
          >
            <Minus className="h-3 w-3" />
          </Button>
          <div className="w-10 text-center font-medium text-sm tabular-nums">
            {item.quantity}
          </div>
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            onClick={onIncrement}
            disabled={isProcessing}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>

        <div className="text-sm font-semibold tabular-nums min-w-[70px] text-right">
          {formatPrice(item.buyPrice * item.quantity)}
        </div>
      </div>
    </div>
  )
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
  dictionary,
}: PurchaseCartProps) {
  const [isFullscreenOpen, setIsFullscreenOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")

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

  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  // Filter items based on search query
  const filteredItems = React.useMemo(() => {
    if (!searchQuery.trim()) return cart.items
    const query = searchQuery.toLowerCase()
    return cart.items.filter(
      (item) =>
        item.productName.toLowerCase().includes(query) ||
        item.productCode.toLowerCase().includes(query) ||
        item.variantDetails.toLowerCase().includes(query) ||
        item.provider.toLowerCase().includes(query)
    )
  }, [cart.items, searchQuery])

  return (
    <>
      <Card className="flex flex-col">
        {/* Fixed Header */}
        <CardHeader className="pb-3 border-b shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingCart className="h-4 w-4" />
              {dictionary.title}
            </CardTitle>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary" className="text-xs">
                {dictionary.counts.items.replace(
                  "{count}",
                  cart.totalItems.toString()
                )}
              </Badge>
              <Badge variant="default" className="text-xs font-semibold">
                {formatPrice(cart.totalValue)}
              </Badge>
              {cart.items.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 ml-1"
                  onClick={() => setIsFullscreenOpen(true)}
                  title={dictionary.expandTitle}
                >
                  <Expand className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        {/* Scrollable Content */}
        <CardContent className="p-0">
          {cart.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center p-6 min-h-[200px]">
              <div className="rounded-full bg-muted p-4 mb-4">
                <Package className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="font-medium mb-1">{dictionary.empty.title}</h3>
              <p className="text-sm text-muted-foreground">
                {dictionary.empty.description}
              </p>
            </div>
          ) : (
            <ScrollArea className="h-[350px]">
              <div className="p-3 space-y-2">
                {cart.items.map((item, index) => (
                  <CartItem
                    key={item.id}
                    item={item}
                    index={index}
                    isProcessing={isProcessing}
                    onIncrement={() =>
                      incrementQuantity(item.id, item.quantity)
                    }
                    onDecrement={() =>
                      decrementQuantity(item.id, item.quantity)
                    }
                    onRemove={() => onRemoveItem(item.id)}
                    formatPrice={formatPrice}
                    dictionary={dictionary.item}
                    compact
                  />
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>

        {/* Fixed Footer */}
        {cart.items.length > 0 && (
          <CardFooter className="flex-col p-3 pt-0 gap-3 border-t shrink-0">
            {/* Summary */}
            <div className="w-full pt-3 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {dictionary.summary.items}
                </span>
                <span className="tabular-nums">{cart.totalItems}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {dictionary.summary.providers}
                </span>
                <span className="tabular-nums">{cart.providers.length}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between font-semibold">
                <span>{dictionary.summary.total}</span>
                <span className="tabular-nums">
                  {formatPrice(cart.totalValue)}
                </span>
              </div>
            </div>

            {/* Notes */}
            <div className="w-full space-y-1.5">
              <Label
                htmlFor="purchase-notes"
                className="text-xs flex items-center gap-1.5"
              >
                <FileText className="h-3 w-3" />
                {dictionary.notes.label}
              </Label>
              <Textarea
                id="purchase-notes"
                placeholder={dictionary.notes.placeholder}
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                rows={2}
                className="resize-none text-sm"
                disabled={isProcessing}
              />
            </div>

            {/* Actions */}
            <div className="w-full flex gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    disabled={isProcessing}
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                    {dictionary.actions.clear}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{dictionary.clearDialog.title}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {dictionary.clearDialog.description.replace(
                        "{count}",
                        cart.totalItems.toString()
                      )}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>
                      {dictionary.clearDialog.cancel}
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={onClearCart}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {dictionary.clearDialog.confirm}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Button
                size="sm"
                className="flex-1"
                onClick={() => onProcessPurchase(notes)}
                disabled={isProcessing}
              >
                {isProcessing
                  ? dictionary.actions.processing
                  : dictionary.actions.purchase.replace(
                      "{count}",
                      cart.totalItems.toString()
                    )}
              </Button>
            </div>
          </CardFooter>
        )}
      </Card>

      {/* Fullscreen Cart Dialog */}
      <Dialog open={isFullscreenOpen} onOpenChange={setIsFullscreenOpen}>
        <DialogContent className="sm:max-w-[98vw] w-[98vw] h-[95vh] flex flex-col p-0 gap-0">
          {/* Dialog Header */}
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              {dictionary.dialog.title}
              <Badge variant="secondary" className="ml-2">
                {dictionary.counts.items.replace(
                  "{count}",
                  cart.totalItems.toString()
                )}
              </Badge>
              <Badge variant="default" className="font-semibold">
                {formatPrice(cart.totalValue)}
              </Badge>
            </DialogTitle>

            {/* Search Bar */}
            <div className="relative mt-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={dictionary.dialog.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-9"
              />
              {searchQuery && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setSearchQuery("")}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
            {searchQuery && (
              <p className="text-sm text-muted-foreground mt-2">
                {dictionary.dialog.showing
                  .replace("{filtered}", filteredItems.length.toString())
                  .replace("{total}", cart.items.length.toString())}
              </p>
            )}
          </DialogHeader>

          {/* Scrollable Items Grid */}
          <div className="flex-1 overflow-y-auto p-6">
            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <Search className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-1">
                  {dictionary.dialog.noItemsTitle}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {dictionary.dialog.noItemsDescription}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredItems.map((item, index) => (
                  <CartItem
                    key={item.id}
                    item={item}
                    index={index}
                    isProcessing={isProcessing}
                    onIncrement={() =>
                      incrementQuantity(item.id, item.quantity)
                    }
                    onDecrement={() =>
                      decrementQuantity(item.id, item.quantity)
                    }
                    onRemove={() => onRemoveItem(item.id)}
                    formatPrice={formatPrice}
                    dictionary={dictionary.item}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Dialog Footer */}
          <div className="px-6 py-4 border-t shrink-0 bg-muted/30">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              {/* Summary */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-sm">
                  <span className="text-muted-foreground">
                    {dictionary.summary.items}:{" "}
                  </span>
                  <span className="font-medium">{cart.totalItems}</span>
                </div>
                <div className="text-sm">
                  <span className="text-muted-foreground">
                    {dictionary.summary.providers}:{" "}
                  </span>
                  <span className="font-medium">{cart.providers.length}</span>
                </div>
                <div className="text-lg font-semibold">
                  {dictionary.summary.total}: {formatPrice(cart.totalValue)}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 w-full sm:w-auto">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" disabled={isProcessing}>
                      <RotateCcw className="h-4 w-4 mr-2" />
                      {dictionary.clearDialog.confirm}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{dictionary.clearDialog.title}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {dictionary.clearDialog.description.replace(
                          "{count}",
                          cart.totalItems.toString()
                        )}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>
                        {dictionary.clearDialog.cancel}
                      </AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          onClearCart()
                          setIsFullscreenOpen(false)
                        }}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {dictionary.clearDialog.confirm}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>

                <Button
                  onClick={() => {
                    onProcessPurchase(notes)
                    setIsFullscreenOpen(false)
                  }}
                  disabled={isProcessing}
                  className="flex-1 sm:flex-none"
                >
                  {isProcessing
                    ? dictionary.actions.processing
                    : dictionary.actions.purchase.replace(
                        "{count}",
                        cart.totalItems.toString()
                      )}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
