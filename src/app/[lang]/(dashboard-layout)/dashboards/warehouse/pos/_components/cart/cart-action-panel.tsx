"use client"

import {
  Banknote,
  ListChecks,
  Loader2,
  LockOpen,
  PauseCircle,
  ShoppingCart,
  Trash2,
} from "lucide-react"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface CartActionPanelProps {
  totalItems: number
  totalPrice: number
  onQuickSale: () => void
  onCheckout: () => void
  onHoldCart: () => void
  onOpenHoldDrawer: () => void
  onClearCart: () => void
  onOpenDrawer: () => void
  holdCount: number
  isProcessing: boolean
  isQuickSaleProcessing: boolean
  isSavingHold: boolean
  hasItems: boolean
}

export function CartActionPanel({
  totalItems,
  totalPrice,
  onQuickSale,
  onCheckout,
  onHoldCart,
  onOpenHoldDrawer,
  onClearCart,
  onOpenDrawer,
  holdCount,
  isProcessing,
  isQuickSaleProcessing,
  isSavingHold,
  hasItems,
}: CartActionPanelProps) {
  const isAnyProcessing = isProcessing || isQuickSaleProcessing || isSavingHold

  return (
    <div className="border-t p-3">
      <div className="grid grid-cols-3 grid-rows-3 gap-2 h-[240px]">
        {/* Row 1, Col 1: Payer en espèces */}
        <Button
          onClick={onQuickSale}
          disabled={!hasItems || isAnyProcessing}
          className={cn(
            "col-start-1 row-start-1 flex-col gap-2 transition-all w-full h-full",
            "bg-emerald-500 hover:bg-emerald-600 text-white font-semibold",
            "disabled:opacity-50 disabled:bg-slate-300"
          )}
        >
          {isQuickSaleProcessing ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="text-xs font-medium">...</span>
            </>
          ) : (
            <>
              <Banknote className="h-8 w-8 stroke-[2.5]" />
              <span className="text-sm font-bold text-center leading-tight">
                Payer en
                <br />
                espèces
              </span>
            </>
          )}
        </Button>

        {/* Row 1, Col 2-3: Net à payer (spans 2 columns) */}
        <div className="col-start-2 col-span-2 row-start-1 bg-slate-50 border border-slate-200 flex flex-col items-center justify-center w-full h-full px-4 py-2 overflow-hidden">
          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
            Net à payer
          </p>
          <div className="flex items-baseline justify-center gap-1">
            <span className="text-4xl font-extrabold text-slate-900 tabular-nums leading-none">
              {totalPrice.toFixed(2)}
            </span>
            <span className="text-lg font-bold text-slate-600">DH</span>
          </div>
          {hasItems && (
            <p className="text-xs text-slate-500 font-medium">
              {totalItems} article{totalItems > 1 ? "s" : ""}
            </p>
          )}
        </div>

        {/* Row 2-3, Col 1: Checkout (spans 2 rows) */}
        <Button
          onClick={onCheckout}
          disabled={!hasItems || isAnyProcessing}
          className={cn(
            "col-start-1 row-start-2 row-span-2 flex-col gap-3 transition-all w-full h-full",
            "bg-blue-500 hover:bg-blue-600 text-white font-semibold",
            "disabled:opacity-50 disabled:bg-slate-300"
          )}
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-10 w-10 animate-spin" />
              <span className="text-base font-semibold">Traitement...</span>
            </>
          ) : (
            <>
              <ShoppingCart className="h-10 w-10 stroke-[2.5]" />
              <span className="text-xl font-bold">Checkout</span>
            </>
          )}
        </Button>

        {/* Row 2, Col 2: Ajouter en attente */}
        <Button
          variant="outline"
          onClick={onHoldCart}
          disabled={!hasItems || isAnyProcessing}
          className={cn(
            "col-start-2 row-start-2 flex-col gap-2 border-2 transition-all justify-center w-full h-full",
            "bg-amber-50 border-amber-300 hover:bg-amber-100 text-amber-800 font-semibold",
            "disabled:opacity-50 disabled:bg-slate-50 disabled:border-slate-200"
          )}
        >
          {isSavingHold ? (
            <Loader2 className="h-6 w-6 animate-spin text-amber-600" />
          ) : (
            <PauseCircle className="h-6 w-6 text-amber-600 stroke-[2.5]" />
          )}
          <span className="text-xs font-bold text-center leading-tight">
            Ajouter en
            <br />
            attente
          </span>
        </Button>

        {/* Row 2, Col 3: Liste en attente */}
        <Button
          variant="outline"
          onClick={onOpenHoldDrawer}
          className={cn(
            "col-start-3 row-start-2 flex-col gap-2 border-2 relative transition-all justify-center w-full h-full",
            "bg-slate-50 border-slate-300 hover:bg-slate-100 text-slate-800 font-semibold"
          )}
        >
          <ListChecks className="h-6 w-6 text-slate-700 stroke-[2.5]" />
          <span className="text-xs font-bold text-center leading-tight">
            List en
            <br />
            attent
          </span>
          {holdCount > 0 && (
            <Badge className="absolute -top-2 -right-2 h-6 min-w-6 px-2 bg-red-500 text-white text-xs font-bold">
              {holdCount}
            </Badge>
          )}
        </Button>

        {/* Row 3, Col 2: Ouvrir tiroir */}
        <Button
          variant="outline"
          onClick={onOpenDrawer}
          className={cn(
            "col-start-2 row-start-3 flex-col gap-2 border-2 transition-all justify-center w-full h-full",
            "bg-purple-50 border-purple-300 hover:bg-purple-100 text-purple-800 font-semibold"
          )}
        >
          <LockOpen className="h-6 w-6 text-purple-600 stroke-[2.5]" />
          <span className="text-xs font-bold text-center leading-tight">
            ouvrir
            <br />
            tiroir
          </span>
        </Button>

        {/* Row 3, Col 3: Supprimer commande */}
        <Button
          variant="outline"
          onClick={onClearCart}
          disabled={!hasItems || isAnyProcessing}
          className={cn(
            "col-start-3 row-start-3 flex-col gap-2 border-2 transition-all justify-center w-full h-full",
            "bg-red-50 border-red-300 hover:bg-red-100 text-red-800 font-semibold",
            "disabled:opacity-50 disabled:bg-slate-50 disabled:border-slate-200"
          )}
        >
          <Trash2 className="h-6 w-6 text-red-600 stroke-[2.5]" />
          <span className="text-xs font-bold text-center leading-tight">
            supprime
            <br />
            command
          </span>
        </Button>
      </div>
    </div>
  )
}
