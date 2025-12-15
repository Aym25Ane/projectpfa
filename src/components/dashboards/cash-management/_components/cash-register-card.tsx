"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import { CalendarClock, Loader2, Plus, Wallet } from "lucide-react"

import type { WarehouseCashBalance } from "../_lib/types"

import { formatCurrency } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { initializeCashBalance } from "../_lib/actions"

interface CashRegisterCardProps {
  warehouseId: number
  cashBalance: WarehouseCashBalance | null
  initialBalance: number
  totalCashSales: number
  totalCashRefunds: number
  totalWithdrawals: number
  currentCash: number
  todayCashSales: number
  todayWithdrawals: number
  canSetInitialBalance?: boolean
}

export function CashRegisterCard({
  warehouseId,
  cashBalance,
  initialBalance,
  totalCashSales,
  totalCashRefunds,
  totalWithdrawals,
  currentCash,
  todayCashSales,
  todayWithdrawals,
  canSetInitialBalance = false,
}: CashRegisterCardProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [amount, setAmount] = useState(
    cashBalance?.initialBalance?.toString() || ""
  )
  const [notes, setNotes] = useState(cashBalance?.notes || "")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const numAmount = parseFloat(amount)
      if (isNaN(numAmount) || numAmount < 0) {
        toast.error("Please enter a valid amount")
        return
      }

      const result = await initializeCashBalance(warehouseId, {
        initialBalance: numAmount,
        notes: notes || undefined,
      })

      if (result.success) {
        toast.success(
          cashBalance ? "Initial balance updated" : "Cash tracking initialized"
        )
        setIsOpen(false)
        router.refresh()
      } else {
        toast.error(result.error || "Failed to save")
      }
    } catch {
      toast.error("An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Cash on Hand</CardTitle>
        <Wallet className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Initial Balance */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Initial Balance</span>
          <div className="flex items-center gap-2">
            <span className="font-medium">
              {formatCurrency(initialBalance)}
            </span>
            {canSetInitialBalance && (
              <Dialog open={isOpen} onOpenChange={setIsOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-6 px-2">
                    {cashBalance ? "Edit" : <Plus className="h-3 w-3" />}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <form onSubmit={handleSubmit}>
                    <DialogHeader>
                      <DialogTitle>
                        {cashBalance
                          ? "Update Initial Balance"
                          : "Initialize Cash Tracking"}
                      </DialogTitle>
                      <DialogDescription>
                        {cashBalance
                          ? "Update the initial cash balance. This affects all calculations."
                          : "Set the starting cash amount to begin tracking."}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                      <div className="grid gap-2">
                        <Label htmlFor="amount">Initial Balance (DH)</Label>
                        <Input
                          id="amount"
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          required
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="notes">Notes (optional)</Label>
                        <Textarea
                          id="notes"
                          placeholder="Any notes about this initial balance..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button type="submit" disabled={isLoading}>
                        {isLoading && (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {cashBalance ? "Update" : "Initialize"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Tracking since date */}
        {cashBalance && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarClock className="h-3 w-3" />
            <span>
              Tracking since{" "}
              {format(new Date(cashBalance.initializedAt), "MMM d, yyyy")}
            </span>
          </div>
        )}

        {/* Total Cash Sales */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">+ Total Cash Sales</span>
          <span className="font-medium text-green-600">
            +{formatCurrency(totalCashSales)}
          </span>
        </div>

        {/* Total Cash Refunds */}
        {totalCashRefunds > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">- Total Cash Refunds</span>
            <span className="font-medium text-red-600">
              -{formatCurrency(totalCashRefunds)}
            </span>
          </div>
        )}

        {/* Total Withdrawals */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">- Total Withdrawals</span>
          <span className="font-medium text-orange-600">
            -{formatCurrency(totalWithdrawals)}
          </span>
        </div>

        {/* Divider */}
        <div className="border-t" />

        {/* Current Cash on Hand */}
        <div className="flex items-center justify-between">
          <span className="font-medium">Cash on Hand</span>
          <span
            className={`text-2xl font-bold ${currentCash < 0 ? "text-red-600" : ""}`}
          >
            {formatCurrency(currentCash)}
          </span>
        </div>

        {/* Today's Activity */}
        {(todayCashSales > 0 || todayWithdrawals > 0) && (
          <>
            <div className="border-t" />
            <div className="text-xs text-muted-foreground">
              <span className="font-medium">Today: </span>
              {todayCashSales > 0 && (
                <span className="text-green-600">
                  +{formatCurrency(todayCashSales)} sales
                </span>
              )}
              {todayCashSales > 0 && todayWithdrawals > 0 && " | "}
              {todayWithdrawals > 0 && (
                <span className="text-orange-600">
                  -{formatCurrency(todayWithdrawals)} withdrawn
                </span>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
