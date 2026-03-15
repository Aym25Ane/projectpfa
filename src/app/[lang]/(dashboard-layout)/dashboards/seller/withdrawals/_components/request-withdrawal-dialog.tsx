"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Wallet, AlertTriangle, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"

import { formatPrice } from "@/lib/format"
import type { DictionaryType } from "@/lib/get-dictionary"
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
  dictionary: DictionaryType
}

export function RequestWithdrawalDialog({
  availableAmount,
  availableCount,
  children,
  dictionary,
}: RequestWithdrawalDialogProps) {
  const t = dictionary.sellerDashboard.withdrawals
  const td = t.requestWithdrawalDialog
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
          `${t.requestNew}! ${formatPrice(result.amount!)} from ${result.orderCount} orders.`
        )
        setOpen(false)
        setNotes("")
        router.refresh()
      } else {
        toast.error(result.error || td.loadError)
      }
    } catch (error) {
      console.error("Failed to create withdrawal:", error)
      toast.error(td.loadError)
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
            {td.title}
          </DialogTitle>
          <DialogDescription>
            {td.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Amount Summary */}
          <div className="rounded-lg border bg-muted/50 p-4">
            <div className="text-center">
              <div className="text-sm text-muted-foreground">
                {td.totalAvailableAmount}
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
                {td.fromDeliveredOrders.replace(
                  "{count}",
                  String(availableCount)
                )}
              </div>
            </div>
          </div>

          {/* Warnings */}
          {isNegative && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>{td.cannotWithdrawTitle}</AlertTitle>
              <AlertDescription>
                {td.negativeAmountMessage}
              </AlertDescription>
            </Alert>
          )}

          {isBelowMinimum && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>{td.minimumNotReachedTitle}</AlertTitle>
              <AlertDescription>
                {td.belowMinimumMessage
                  .replace("{minimum}", formatPrice(MINIMUM_WITHDRAWAL_AMOUNT))
                  .replace(
                    "{remaining}",
                    formatPrice(MINIMUM_WITHDRAWAL_AMOUNT - availableAmount)
                  )}
              </AlertDescription>
            </Alert>
          )}

          {canWithdraw && (
            <>
              <Alert className="border-green-500/20 bg-green-50/50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <AlertTitle className="text-green-700 dark:text-green-400">
                  {td.readyTitle}
                </AlertTitle>
                <AlertDescription className="text-green-600 dark:text-green-500">
                  {td.readyMessage
                    .replace("{count}", String(availableCount))
                    .replace("{amount}", formatPrice(availableAmount))}
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="notes">{t.requestForm.notes}</Label>
                <Textarea
                  id="notes"
                  placeholder={t.requestForm.notesPlaceholder}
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
            {td.cancelButton}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canWithdraw || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {td.submitting}
              </>
            ) : (
              <>
                <Wallet className="mr-2 h-4 w-4" />
                {td.requestButton.replace("{amount}", formatPrice(availableAmount))}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
