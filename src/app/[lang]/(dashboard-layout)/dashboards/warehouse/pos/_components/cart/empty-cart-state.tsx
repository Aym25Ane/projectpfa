"use client"

import { ShoppingCart } from "lucide-react"

export function EmptyCartState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center px-4">
      <div className="w-24 h-24 rounded-full bg-slate-100 flex items-center justify-center mb-4">
        <ShoppingCart className="h-12 w-12 text-slate-400" />
      </div>
      <h3 className="text-lg font-medium text-slate-600 mb-2">Panier vide</h3>
      <p className="text-sm text-slate-400 max-w-[200px]">
        Scannez un produit ou sélectionnez depuis la grille pour commencer
      </p>
    </div>
  )
}
