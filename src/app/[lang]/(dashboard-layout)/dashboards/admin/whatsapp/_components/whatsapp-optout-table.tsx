"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Ban, Plus, Trash2, UserCheck } from "lucide-react"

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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { addOptOut, removeOptOut } from "../_lib/actions"

interface OptOut {
  id: string
  phoneNumber: string
  optedOutAt: Date
  reason: string | null
}

interface WhatsAppOptOutTableProps {
  optOuts: OptOut[]
}

export function WhatsAppOptOutTable({ optOuts }: WhatsAppOptOutTableProps) {
  const [isPending, startTransition] = useTransition()
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [newPhoneNumber, setNewPhoneNumber] = useState("")
  const [newReason, setNewReason] = useState("ADMIN_BLOCK")

  const handleRemove = async (phoneNumber: string) => {
    startTransition(async () => {
      const result = await removeOptOut(phoneNumber)
      if (result.success) {
        toast.success("Number unblocked successfully")
      } else {
        toast.error(result.error || "Failed to unblock number")
      }
    })
  }

  const handleAdd = async () => {
    if (!newPhoneNumber.trim()) {
      toast.error("Please enter a phone number")
      return
    }

    startTransition(async () => {
      const result = await addOptOut(newPhoneNumber, newReason)
      if (result.success) {
        toast.success("Number blocked successfully")
        setAddDialogOpen(false)
        setNewPhoneNumber("")
        setNewReason("ADMIN_BLOCK")
      } else {
        toast.error(result.error || "Failed to block number")
      }
    })
  }

  const getReasonBadge = (reason: string | null) => {
    switch (reason) {
      case "USER_REQUEST":
        return <Badge variant="secondary">User Request</Badge>
      case "SPAM_REPORT":
        return <Badge variant="destructive">Spam Report</Badge>
      case "ADMIN_BLOCK":
        return <Badge variant="outline">Admin Block</Badge>
      default:
        return <Badge variant="secondary">Unknown</Badge>
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5" />
              Blocked Numbers
            </CardTitle>
            <CardDescription>
              Users who have opted out or been blocked from receiving messages
            </CardDescription>
          </div>

          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Block Number
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Block Phone Number</DialogTitle>
                <DialogDescription>
                  Add a phone number to the block list. This number will not
                  receive any WhatsApp messages.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="phoneNumber">Phone Number</Label>
                  <Input
                    id="phoneNumber"
                    placeholder="212612345678"
                    value={newPhoneNumber}
                    onChange={(e) => setNewPhoneNumber(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Enter the phone number with country code (no + sign needed)
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Select value={newReason} onValueChange={setNewReason}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN_BLOCK">Admin Block</SelectItem>
                      <SelectItem value="USER_REQUEST">User Request</SelectItem>
                      <SelectItem value="SPAM_REPORT">Spam Report</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setAddDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button onClick={handleAdd} disabled={isPending}>
                  {isPending ? "Blocking..." : "Block Number"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {optOuts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <UserCheck className="h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-medium">No blocked numbers</h3>
            <p className="text-sm text-muted-foreground">
              Users who send STOP will appear here
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Phone Number</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {optOuts.map((optOut) => (
                <TableRow key={optOut.id}>
                  <TableCell className="font-mono">
                    {optOut.phoneNumber}
                  </TableCell>
                  <TableCell>{getReasonBadge(optOut.reason)}</TableCell>
                  <TableCell>
                    {new Date(optOut.optedOutAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Unblock Number?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will allow {optOut.phoneNumber} to receive
                            WhatsApp messages again. Are you sure?
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleRemove(optOut.phoneNumber)}
                          >
                            Unblock
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
