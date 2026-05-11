"use client"

import * as React from "react"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"
import { Check, Clock, MapPin, Package, Phone, User, X } from "lucide-react"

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
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import {
  approveDeliveryRequest,
  rejectDeliveryRequest,
} from "../../_lib/actions"
import { formatDeliveryCopy } from "@/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n"

interface RequestCardProps {
  request: DeliveryRequestWithRelations
  dictionary?: Record<string, string>
}

export function RequestCard({ request, dictionary }: RequestCardProps) {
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
        toast.success(
          formatDeliveryCopy(
            dictionary?.approved ?? "Request approved - {name} assigned",
            { name: personnelName }
          )
        )
      } else {
        toast.error(result.error || dictionary?.approveError || "Failed to approve request")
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
        toast.success(dictionary?.rejected ?? "Request rejected")
        setShowRejectDialog(false)
        setRejectNote("")
      } else {
        toast.error(result.error || dictionary?.rejectError || "Failed to reject request")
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
            {formatDeliveryCopy(
              dictionary?.order ?? "Order #{orderNumber}",
              { orderNumber: order.orderNumber }
            )}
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
            <span className="text-muted-foreground">
              {dictionary?.codAmount ?? "COD Amount"}
            </span>
            <span className="font-semibold">
              {delivery.codAmount?.toFixed(2) || "0.00"} MAD
            </span>
          </div>
        </div>

        {/* Personnel Note */}
        {request.personnelNote && (
          <div className="rounded-lg border border-dashed p-3">
            <p className="text-xs text-muted-foreground">
              {dictionary?.personnelNote ?? "Personnel Note:"}
            </p>
            <p className="mt-1 text-sm">{request.personnelNote}</p>
          </div>
        )}

        {/* Warehouse Info */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {formatDeliveryCopy(
              dictionary?.fromWarehouse ?? "From: {warehouse}",
              { warehouse: personnel.warehouse.name }
            )}
          </span>
          <Badge variant="outline" className="text-xs">
            {personnel.vehicleType}
          </Badge>
        </div>
      </CardContent>

      <CardFooter className="gap-2">
        <Button className="flex-1" onClick={handleApprove} disabled={isPending}>
          <Check className="mr-2 h-4 w-4" />
          {dictionary?.approve ?? "Approve"}
        </Button>

        <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" className="flex-1" disabled={isPending}>
              <X className="mr-2 h-4 w-4" />
              {dictionary?.reject ?? "Reject"}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {dictionary?.rejectTitle ?? "Reject Request"}
              </DialogTitle>
              <DialogDescription>
                {formatDeliveryCopy(
                  dictionary?.rejectDescription ??
                    "Provide a reason for rejecting this delivery request from {name}.",
                  { name: personnelName }
                )}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="reject-note">
                {dictionary?.reason ?? "Reason (optional)"}
              </Label>
              <Textarea
                id="reject-note"
                placeholder={
                  dictionary?.reasonPlaceholder ??
                  "e.g., Area too far, Delivery already assigned..."
                }
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
              />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">
                  {dictionary?.cancel ?? "Cancel"}
                </Button>
              </DialogClose>
              <Button
                variant="destructive"
                onClick={handleReject}
                disabled={isPending}
              >
                {dictionary?.rejectAction ?? "Reject Request"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardFooter>
    </Card>
  )
}
