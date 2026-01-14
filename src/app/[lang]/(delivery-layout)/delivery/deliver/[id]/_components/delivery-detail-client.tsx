"use client"

import * as React from "react"
import Link from "next/link"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Phone,
  XCircle,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Textarea } from "@/components/ui/textarea"
import { DeliveryStatusBadge } from "../../../_components/delivery-status-badge"
import {
  completeDelivery,
  reportDeliveryIssue,
  updateDeliveryStatus,
} from "../../../_lib/actions"

interface DeliveryDetailClientProps {
  locale: string
  deliveryId: string
}

export function DeliveryDetailClient({
  locale,
  deliveryId,
}: DeliveryDetailClientProps) {
  const [delivery, setDelivery] = React.useState<any>(null)
  const [loading, setLoading] = React.useState(true)
  const [updating, setUpdating] = React.useState(false)
  const [showCompleteDialog, setShowCompleteDialog] = React.useState(false)
  const [showIssueDialog, setShowIssueDialog] = React.useState(false)

  // Complete form state
  const [recipientName, setRecipientName] = React.useState("")
  const [codCollected, setCodCollected] = React.useState(false)
  const [completeNotes, setCompleteNotes] = React.useState("")

  // Issue form state
  const [issueStatus, setIssueStatus] = React.useState<string>("")
  const [issueReason, setIssueReason] = React.useState("")
  const [issueNotes, setIssueNotes] = React.useState("")

  const loadDelivery = React.useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/delivery/${deliveryId}`)
      if (response.ok) {
        const data = await response.json()
        setDelivery(data)
      } else {
        toast.error("Failed to load delivery details")
      }
    } catch (_error) {
      // Fallback - the component will show loading state
    } finally {
      setLoading(false)
    }
  }, [deliveryId])

  React.useEffect(() => {
    loadDelivery()
  }, [loadDelivery])

  const handleStatusUpdate = async (newStatus: string) => {
    setUpdating(true)
    try {
      const result = await updateDeliveryStatus(deliveryId, newStatus)
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Status updated!")
        setDelivery((d: any) => ({ ...d, status: newStatus }))
      }
    } finally {
      setUpdating(false)
    }
  }

  const handleComplete = async () => {
    if (delivery?.codAmount && !codCollected) {
      toast.error("Please confirm COD collection")
      return
    }

    setUpdating(true)
    try {
      const result = await completeDelivery(deliveryId, {
        recipientName: recipientName || undefined,
        codCollected,
        notes: completeNotes || undefined,
      })
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Delivery completed!")
        setShowCompleteDialog(false)
        setDelivery((d: any) => ({ ...d, status: "DELIVERED" }))
      }
    } finally {
      setUpdating(false)
    }
  }

  const handleReportIssue = async () => {
    if (!issueStatus || !issueReason) {
      toast.error("Please select status and provide a reason")
      return
    }

    setUpdating(true)
    try {
      const result = await reportDeliveryIssue(deliveryId, {
        status: issueStatus as any,
        failureReason: issueReason,
        notes: issueNotes || undefined,
      })
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success("Issue reported!")
        setShowIssueDialog(false)
        setDelivery((d: any) => ({ ...d, status: issueStatus }))
      }
    } finally {
      setUpdating(false)
    }
  }

  const openGoogleMaps = () => {
    if (delivery?.recipientAddress) {
      const query = encodeURIComponent(
        `${delivery.recipientAddress}, ${delivery.recipientCity}`
      )
      window.open(
        `https://www.google.com/maps/search/?api=1&query=${query}`,
        "_blank"
      )
    }
  }

  const callCustomer = () => {
    if (delivery?.recipientPhone) {
      window.open(`tel:${delivery.recipientPhone}`, "_self")
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!delivery) {
    return (
      <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
        <Button asChild variant="ghost" size="sm" className="w-fit">
          <Link href={`/${locale}/delivery/assigned`}>
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Card>
          <CardContent className="flex flex-col items-center p-6 text-center">
            <Package className="mb-3 h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold text-sm">Delivery Not Found</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              This delivery may have been removed or you don&apos;t have access.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const isTerminal = ["DELIVERED", "RETURNED", "CANCELLED", "REFUSED"].includes(
    delivery.status
  )

  return (
    <div className="flex flex-col gap-4 p-4 pb-32 sm:gap-5 sm:p-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="h-8 w-8">
          <Link href={`/${locale}/delivery/assigned`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="font-mono text-base font-bold truncate">
            {delivery.order?.orderNumber ?? delivery.deliveryNumber}
          </h1>
          <DeliveryStatusBadge status={delivery.status} />
        </div>
      </div>

      {/* Customer Info */}
      <Card>
        <CardHeader className="pb-2 p-3">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide">
            Customer
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-3 pt-0">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium">{delivery.recipientAddress}</p>
              <p className="text-xs text-muted-foreground">
                {delivery.recipientCity}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={openGoogleMaps}
              className="shrink-0 h-7 text-xs px-2"
            >
              <Navigation className="mr-1 h-3 w-3" />
              Navigate
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span className="flex-1 truncate text-xs">
              {delivery.recipientPhone}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={callCustomer}
              className="shrink-0 h-7 text-xs px-2"
            >
              <Phone className="mr-1 h-3 w-3" />
              Call
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* COD Info */}
      {delivery.codAmount && (
        <Card
          className={
            delivery.codCollected ? "border-green-500" : "border-amber-500"
          }
        >
          <CardContent className="flex items-center justify-between p-3">
            <div>
              <p className="text-xs font-medium">Cash on Delivery</p>
              <p className="text-xl font-bold">
                {delivery.codAmount.toFixed(2)} MAD
              </p>
            </div>
            {delivery.codCollected ? (
              <Badge className="bg-green-500 text-xs">Collected</Badge>
            ) : (
              <Badge className="bg-amber-500 text-xs">To Collect</Badge>
            )}
          </CardContent>
        </Card>
      )}

      {/* Order Items */}
      {delivery.order?.orderItems && (
        <Card>
          <CardHeader className="pb-2 p-3">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide">
              Items ({delivery.order.orderItems.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="space-y-2">
              {delivery.order.orderItems.map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-md bg-muted/50 p-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">
                      {item.productVariantAssignment?.product?.name ??
                        "Product"}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {item.productVariantAssignment?.productVariant?.name ??
                        "Variant"}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="ml-2 shrink-0 text-[10px]"
                  >
                    x{item.quantity}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Buttons - Fixed at bottom */}
      {!isTerminal && (
        <div className="fixed bottom-20 left-0 right-0 border-t bg-background p-3">
          <div className="mx-auto flex max-w-3xl gap-2">
            {delivery.status === "NEW_PARCEL" && (
              <Button
                className="flex-1"
                size="sm"
                onClick={() => handleStatusUpdate("PICKED_UP")}
                disabled={updating}
              >
                {updating ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Package className="mr-1 h-3 w-3" />
                )}
                Pick Up
              </Button>
            )}

            {delivery.status === "PICKED_UP" && (
              <Button
                className="flex-1"
                size="sm"
                onClick={() => handleStatusUpdate("IN_PROGRESS")}
                disabled={updating}
              >
                {updating ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <Navigation className="mr-1 h-3 w-3" />
                )}
                Start Delivery
              </Button>
            )}

            {["IN_PROGRESS", "DISTRIBUTION", "NO_ANSWER", "POSTPONED"].includes(
              delivery.status
            ) && (
              <>
                <Button
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  size="sm"
                  onClick={() => setShowCompleteDialog(true)}
                  disabled={updating}
                >
                  <CheckCircle className="mr-1 h-3 w-3" />
                  Delivered
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  size="sm"
                  onClick={() => setShowIssueDialog(true)}
                  disabled={updating}
                >
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Issue
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Complete Delivery Dialog */}
      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Delivery</DialogTitle>
            <DialogDescription>
              Confirm delivery completion details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Recipient Name (optional)</Label>
              <Input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Who received the package?"
              />
            </div>
            {delivery?.codAmount && (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="font-medium">COD Amount</p>
                  <p className="text-xl font-bold">
                    {delivery.codAmount.toFixed(2)} MAD
                  </p>
                </div>
                <Button
                  variant={codCollected ? "default" : "outline"}
                  onClick={() => setCodCollected(!codCollected)}
                  className={
                    codCollected ? "bg-green-600 hover:bg-green-700" : ""
                  }
                >
                  {codCollected ? (
                    <>
                      <CheckCircle className="mr-2 h-4 w-4" />
                      Collected
                    </>
                  ) : (
                    "Mark as Collected"
                  )}
                </Button>
              </div>
            )}
            <div>
              <Label>Notes (optional)</Label>
              <Textarea
                value={completeNotes}
                onChange={(e) => setCompleteNotes(e.target.value)}
                placeholder="Any notes about this delivery..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCompleteDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleComplete}
              disabled={updating || (delivery?.codAmount && !codCollected)}
              className="bg-green-600 hover:bg-green-700"
            >
              {updating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle className="mr-2 h-4 w-4" />
              )}
              Complete Delivery
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Report Issue Dialog */}
      <Dialog open={showIssueDialog} onOpenChange={setShowIssueDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Issue</DialogTitle>
            <DialogDescription>
              What happened with this delivery?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Issue Type</Label>
              <Select value={issueStatus} onValueChange={setIssueStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select issue type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NO_ANSWER">No Answer</SelectItem>
                  <SelectItem value="UNREACHABLE">Unreachable</SelectItem>
                  <SelectItem value="PHONE_NUMBER_ERROR">
                    Wrong Phone Number
                  </SelectItem>
                  <SelectItem value="NO_ADDRESS">
                    No Address / Wrong Address
                  </SelectItem>
                  <SelectItem value="POSTPONED">
                    Customer Wants to Postpone
                  </SelectItem>
                  <SelectItem value="REFUSED">Customer Refused</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reason</Label>
              <Input
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
                placeholder="Brief description of the issue"
              />
            </div>
            <div>
              <Label>Additional Notes (optional)</Label>
              <Textarea
                value={issueNotes}
                onChange={(e) => setIssueNotes(e.target.value)}
                placeholder="Any additional details..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowIssueDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleReportIssue}
              disabled={updating || !issueStatus || !issueReason}
              variant="destructive"
            >
              {updating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="mr-2 h-4 w-4" />
              )}
              Report Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
