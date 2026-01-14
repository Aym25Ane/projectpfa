"use client"

import * as React from "react"
import { Check, Clock, MapPin, Package, Phone, User, X } from "lucide-react"
import { toast } from "sonner"

import { formatDistanceToNow } from "date-fns"

import type { DeliveryRequestWithRelations } from "../../_lib/actions"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import {
  approveDeliveryRequest,
  rejectDeliveryRequest,
} from "../../_lib/actions"

interface RequestCardProps {
  request: DeliveryRequestWithRelations
}

export function RequestCard({ request }: RequestCardProps) {
  const [isPending, startTransition] = React.useTransition()
  const [rejectNote, setRejectNote] = React.useState("")
  const [showRejectDialog, setShowRejectDialog] = React.useState(false)

  const personnel = request.deliveryPersonnel
  const delivery = request.internalDelivery
  const order = delivery.order

  const personnelName = `${personnel.user.firstName} ${personnel.user.lastName}`

  const handleApprove = () => {
    startTransition(async () => {
      const result = await approveDeliveryRequest({
        requestId: request.id,
      })

      if (result.success) {
        toast.success(`Request approved - ${personnelName} assigned`)
      } else {
        toast.error(result.error || "Failed to approve request")
      }
    })
  }

  const handleReject = () => {
    startTransition(async () => {
      const result = await rejectDeliveryRequest({
        requestId: request.id,
        responseNote: rejectNote,
      })

      if (result.success) {
        toast.success("Request rejected")
        setShowRejectDialog(false)
        setRejectNote("")
      } else {
        toast.error(result.error || "Failed to reject request")
      }
    })
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={personnel.user.image || undefined} />
              <AvatarFallback>
                {personnel.user.firstName?.[0]}
                {personnel.user.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">{personnelName}</CardTitle>
              <CardDescription className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {personnel.phoneNumber}
              </CardDescription>
            </div>
          </div>
          <Badge variant="secondary" className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatDistanceToNow(new Date(request.requestedAt), {
              addSuffix: true,
            })}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Order Info */}
        <div className="rounded-lg border bg-muted/50 p-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Package className="h-4 w-4 text-primary" />
            Order #{order.orderNumber}
          </div>
          <div className="mt-2 grid gap-1 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <User className="h-3.5 w-3.5" />
              {order.customer.name}
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5" />
              {delivery.recipientCity}
            </div>
          </div>
          <Separator className="my-2" />
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">COD Amount</span>
            <span className="font-semibold">
              {delivery.codAmount?.toFixed(2) || "0.00"} MAD
            </span>
          </div>
        </div>

        {/* Personnel Note */}
        {request.personnelNote && (
          <div className="rounded-lg border border-dashed p-3">
            <p className="text-xs text-muted-foreground">Personnel Note:</p>
            <p className="mt-1 text-sm">{request.personnelNote}</p>
          </div>
        )}

        {/* Warehouse Info */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>From: {personnel.warehouse.name}</span>
          <Badge variant="outline" className="text-xs">
            {personnel.vehicleType}
          </Badge>
        </div>
      </CardContent>

      <CardFooter className="gap-2">
        <Button
          className="flex-1"
          onClick={handleApprove}
          disabled={isPending}
        >
          <Check className="mr-2 h-4 w-4" />
          Approve
        </Button>

        <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex-1" disabled={isPending}>
              <X className="mr-2 h-4 w-4" />
              Reject
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject Request</DialogTitle>
              <DialogDescription>
                Provide a reason for rejecting this delivery request from{" "}
                {personnelName}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="reject-note">Reason (optional)</Label>
              <Textarea
                id="reject-note"
                placeholder="e.g., Area too far, Delivery already assigned..."
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={isPending}
              >
                Reject Request
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardFooter>
    </Card>
  )
}
