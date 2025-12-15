"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { toast } from "sonner"
import { ArrowDownFromLine, Loader2, Trash2 } from "lucide-react"

import type { CashWithdrawal } from "../_lib/types"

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
import { deleteWithdrawal, recordWithdrawal } from "../_lib/actions"

interface WithdrawalsCardProps {
  warehouseId: number
  withdrawals: CashWithdrawal[]
  totalWithdrawals: number
  canWithdraw?: boolean
}

export function WithdrawalsCard({
  warehouseId,
  withdrawals,
  totalWithdrawals,
  canWithdraw = true,
}: WithdrawalsCardProps) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const numAmount = parseFloat(amount)
      if (isNaN(numAmount) || numAmount <= 0) {
        toast.error("Please enter a valid amount")
        return
      }

      const result = await recordWithdrawal(warehouseId, {
        amount: numAmount,
        reason: reason || undefined,
      })

      if (result.success) {
        toast.success("Withdrawal recorded")
        setIsOpen(false)
        setAmount("")
        setReason("")
        router.refresh()
      } else {
        toast.error(result.error || "Failed to record withdrawal")
      }
    } catch {
      toast.error("An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (id: number) => {
    setDeletingId(id)
    try {
      const result = await deleteWithdrawal(id)
      if (result.success) {
        toast.success("Withdrawal deleted")
        router.refresh()
      } else {
        toast.error(result.error || "Failed to delete")
      }
    } catch {
      toast.error("An error occurred")
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">Withdrawals Today</CardTitle>
        {canWithdraw && (
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <ArrowDownFromLine className="h-4 w-4 mr-2" />
                Withdraw
              </Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleSubmit}>
                <DialogHeader>
                  <DialogTitle>Record Withdrawal</DialogTitle>
                  <DialogDescription>
                    Record a cash withdrawal from the register.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="withdrawal-amount">Amount (DH)</Label>
                    <Input
                      id="withdrawal-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="withdrawal-reason">Reason (optional)</Label>
                    <Textarea
                      id="withdrawal-reason"
                      placeholder="e.g., Daily collection, Bank deposit..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={isLoading}>
                    {isLoading && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Record Withdrawal
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {withdrawals.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No withdrawals today
          </p>
        ) : (
          <>
            {withdrawals.map((withdrawal) => (
              <div
                key={withdrawal.id}
                className="flex items-start justify-between py-2 border-b last:border-0"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-red-600">
                      -{formatCurrency(withdrawal.amount)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(withdrawal.withdrawnAt), "HH:mm")}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    by {withdrawal.withdrawnBy.firstName}{" "}
                    {withdrawal.withdrawnBy.lastName}
                  </div>
                  {withdrawal.reason && (
                    <div className="text-xs text-muted-foreground italic">
                      &quot;{withdrawal.reason}&quot;
                    </div>
                  )}
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-red-600"
                      disabled={deletingId === withdrawal.id}
                    >
                      {deletingId === withdrawal.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Withdrawal?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will remove the withdrawal of{" "}
                        {formatCurrency(withdrawal.amount)} from the record.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDelete(withdrawal.id)}
                        className="bg-red-600 hover:bg-red-700"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ))}

            {/* Total */}
            <div className="pt-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Total Withdrawn</span>
                <span className="font-bold text-red-600">
                  -{formatCurrency(totalWithdrawals)}
                </span>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
