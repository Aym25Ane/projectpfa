"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Wallet, AlertTriangle, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"

import { formatPrice } from "@/lib/format"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { createWithdrawalRequestForAll } from "../_lib/actions"

const MINIMUM_WITHDRAWAL_AMOUNT = 100

interface RequestWithdrawalDialogProps {
  availableAmount: number
  availableCount: number
  children: React.ReactNode
}

export function RequestWithdrawalDialog({
  availableAmount,
  availableCount,
  children,
}: RequestWithdrawalDialogProps) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [notes, setNotes] = React.useState("")

  const canWithdraw = availableAmount >= MINIMUM_WITHDRAWAL_AMOUNT
  const isNegative = availableAmount < 0
  const isBelowMinimum = availableAmount > 0 && availableAmount < MINIMUM_WITHDRAWAL_AMOUNT

  const handleSubmit = async () => {
    if (!canWithdraw) return

    setIsSubmitting(true)
    try {
      const result = await createWithdrawalRequestForAll({
        notes: notes.trim() || undefined,
      })

      if (result.success) {
        toast.success(
          `Withdrawal request submitted! ${formatPrice(result.amount!)} from ${result.orderCount} orders.`
        )
        setOpen(false)
        setNotes("")
        router.refresh()
      } else {
        toast.error(result.error || "Failed to create withdrawal request")
      }
    } catch (error) {
      console.error("Failed to create withdrawal:", error)
      toast.error("Failed to create withdrawal request")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            Request Withdrawal
          </DialogTitle>
          <DialogDescription>
            Request a withdrawal for all your available benefits from completed orders.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Amount Summary */}
          <div className="rounded-lg border bg-muted/50 p-4">
            <div className="text-center">
              <div className="text-sm text-muted-foreground">
                Total Available Amount
              </div>
              <div
                className={`text-3xl font-bold ${
                  isNegative
                    ? "text-red-600"
                    : canWithdraw
                      ? "text-green-600"
                      : "text-amber-600"
                }`}
              >
                {formatPrice(availableAmount)}
              </div>
              <div className="text-sm text-muted-foreground">
                from {availableCount} delivered orders
              </div>
            </div>
          </div>

          {/* Warnings */}
          {isNegative && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Cannot Request Withdrawal</AlertTitle>
              <AlertDescription>
                Your total available amount is negative due to order adjustments
                (returns, cancellations, or delivery fee deductions). You need a
                positive balance to request a withdrawal.
              </AlertDescription>
            </Alert>
          )}

          {isBelowMinimum && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Minimum Not Reached</AlertTitle>
              <AlertDescription>
                The minimum withdrawal amount is {formatPrice(MINIMUM_WITHDRAWAL_AMOUNT)}.
                You need {formatPrice(MINIMUM_WITHDRAWAL_AMOUNT - availableAmount)} more
                to request a withdrawal.
              </AlertDescription>
            </Alert>
          )}

          {canWithdraw && (
            <>
              <Alert className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <AlertTitle className="text-green-700 dark:text-green-400">
                  Ready to Withdraw
                </AlertTitle>
                <AlertDescription className="text-green-600 dark:text-green-500">
                  Your withdrawal request will include all {availableCount} available
                  orders totaling {formatPrice(availableAmount)}.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any notes for the admin..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canWithdraw || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Wallet className="mr-2 h-4 w-4" />
                Request {formatPrice(availableAmount)}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
