"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeft, CreditCard, MapPin, Phone, User } from "lucide-react"

import type { EditCustomerInfoStepProps } from "../types"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { lookupCustomerForOrderEdit } from "../_lib/actions"

export function EditCustomerInfoStep({
  orderId,
  order,
  deliveryFees,
}: EditCustomerInfoStepProps) {
  const router = useRouter()

  // Form state
  const [customerData, setCustomerData] = React.useState({
    name: order.customer.name || "",
    phone: order.customer.phone,
    address: order.address,
    notes: order.notes || "",
  })

  const [selectedDeliveryFeeId, setSelectedDeliveryFeeId] = React.useState(
    order.deliveryFeeId
  )
  const [paymentMethod, setPaymentMethod] = React.useState(order.paymentMethod)
  const [customerHistory, setCustomerHistory] = React.useState<any>(null)
  const [isLookingUp, setIsLookingUp] = React.useState(false)

  // Get cart items from session storage
  const [cartItems] = React.useState(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem("editOrderCartItems")
      return saved ? JSON.parse(saved) : []
    }
    return []
  })

  // Calculate totals
  const activeItems = cartItems.filter((item: any) => !item.isRemoved)
  const totalItems = activeItems.reduce(
    (sum: number, item: any) => sum + item.quantity,
    0
  )
  const totalValue = activeItems.reduce(
    (sum: number, item: any) => sum + item.sellingPrice * item.quantity,
    0
  )

  const selectedDeliveryFee = deliveryFees.find(
    (fee) => fee.id === selectedDeliveryFeeId
  )
  const finalTotal = totalValue + (selectedDeliveryFee?.fee || 0)

  // Handle customer phone lookup
  const handlePhoneLookup = async () => {
    if (customerData.phone.length < 10) return

    setIsLookingUp(true)
    try {
      const result = await lookupCustomerForOrderEdit({
        phone: customerData.phone,
        excludeOrderId: orderId,
      })

      if (result.success && result.data) {
        setCustomerHistory(result.data)
        if (result.data.name && !customerData.name) {
          setCustomerData((prev) => ({
            ...prev,
            name: result.data.name,
          }))
        }
        toast.success("Customer found")
      } else {
        setCustomerHistory(null)
        toast.info("New customer")
      }
    } catch (error) {
      console.error("Error looking up customer:", error)
      toast.error("Failed to lookup customer")
    } finally {
      setIsLookingUp(false)
    }
  }

  // Handle proceeding to summary
  const handleProceedToSummary = () => {
    // Validate form
    if (!customerData.name.trim()) {
      toast.error("Customer name is required")
      return
    }

    if (!customerData.phone.trim()) {
      toast.error("Customer phone is required")
      return
    }

    if (!customerData.address.trim()) {
      toast.error("Customer address is required")
      return
    }

    if (!selectedDeliveryFeeId) {
      toast.error("Please select a delivery option")
      return
    }

    // Save customer data to session storage
    sessionStorage.setItem(
      "editOrderCustomerData",
      JSON.stringify({
        customerData,
        selectedDeliveryFeeId,
        paymentMethod,
      })
    )

    router.push(`/dashboards/admin/orders/${orderId}/edit?step=3`)
  }

  // Handle going back
  const handleGoBack = () => {
    router.push(`/dashboards/admin/orders/${orderId}/edit?step=1`)
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Content */}
      <div className="lg:col-span-2 space-y-6">
        {/* Customer Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Customer Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="flex gap-2">
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="Customer phone number"
                    value={customerData.phone}
                    onChange={(e) =>
                      setCustomerData((prev) => ({
                        ...prev,
                        phone: e.target.value,
                      }))
                    }
                    onBlur={handlePhoneLookup}
                  />
                  <Button
                    variant="outline"
                    onClick={handlePhoneLookup}
                    disabled={isLookingUp || customerData.phone.length < 10}
                  >
                    {isLookingUp ? "..." : <Phone className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="Customer full name"
                  value={customerData.name}
                  onChange={(e) =>
                    setCustomerData((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Delivery Address</Label>
              <Textarea
                id="address"
                placeholder="Complete delivery address"
                value={customerData.address}
                onChange={(e) =>
                  setCustomerData((prev) => ({
                    ...prev,
                    address: e.target.value,
                  }))
                }
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Order Notes (Optional)</Label>
              <Textarea
                id="notes"
                placeholder="Special instructions or notes for this order..."
                value={customerData.notes}
                onChange={(e) =>
                  setCustomerData((prev) => ({
                    ...prev,
                    notes: e.target.value,
                  }))
                }
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Delivery Options */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Delivery Options
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Select Delivery City</Label>
              <Select
                value={selectedDeliveryFeeId?.toString() || ""}
                onValueChange={(value) =>
                  setSelectedDeliveryFeeId(parseInt(value))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose delivery city" />
                </SelectTrigger>
                <SelectContent>
                  {deliveryFees.map((fee) => (
                    <SelectItem key={fee.id} value={fee.id.toString()}>
                      {fee.city} - {formatPrice(fee.fee)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Payment Method */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Payment Method
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select
              value={paymentMethod}
              onValueChange={(value: any) => setPaymentMethod(value)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CASH_ON_DELIVERY">
                  Cash on Delivery
                </SelectItem>
                <SelectItem value="CREDIT_CARD">Credit Card</SelectItem>
                <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Customer History */}
        {customerHistory && (
          <Card>
            <CardHeader>
              <CardTitle>Customer Order History</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-primary">
                      {customerHistory.stats.totalOrders}
                    </p>
                    <p className="text-muted-foreground">Total Orders</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">
                      {formatPrice(customerHistory.stats.totalSpent)}
                    </p>
                    <p className="text-muted-foreground">Total Spent</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600">
                      {customerHistory.stats.totalItems}
                    </p>
                    <p className="text-muted-foreground">Items Bought</p>
                  </div>
                </div>

                {customerHistory.isBlacklisted && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded">
                    <Badge variant="destructive">Customer is Blacklisted</Badge>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Sidebar */}
      <div className="space-y-6">
        {/* Order Summary */}
        <Card>
          <CardHeader>
            <CardTitle>Updated Order Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Items:</span>
                <span>{totalItems}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>{formatPrice(totalValue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Delivery Fee:</span>
                <span>{formatPrice(selectedDeliveryFee?.fee || 0)}</span>
              </div>
            </div>

            <Separator />

            <div className="flex justify-between font-medium">
              <span>Total:</span>
              <span className="text-green-600">{formatPrice(finalTotal)}</span>
            </div>

            <div className="pt-2 text-xs text-muted-foreground">
              <p>Original Total: {formatPrice(order.finalPrice)}</p>
              <p
                className={
                  finalTotal !== order.finalPrice ? "text-amber-600" : ""
                }
              >
                Difference: {formatPrice(finalTotal - order.finalPrice)}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="space-y-3">
          <Button
            onClick={handleProceedToSummary}
            className="w-full"
            disabled={totalItems === 0}
          >
            Review & Save Changes
          </Button>

          <Button variant="outline" onClick={handleGoBack} className="w-full">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Products
          </Button>
        </div>
      </div>
    </div>
  )
}
