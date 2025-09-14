"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { 
  CreditCard, 
  Banknote, 
  Smartphone, 
  Building2, 
  Receipt, 
  Check,
  ArrowLeft 
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { POSCustomer } from "../types"

// Payment method options with icons and labels
const PAYMENT_METHODS = [
  {
    value: "CASH" as const,
    label: "Cash",
    description: "Cash payment",
    icon: Banknote,
    color: "bg-green-500",
    popular: true
  },
  {
    value: "CASH_ON_DELIVERY" as const,
    label: "Cash on Delivery",
    description: "Pay when delivered",
    icon: Receipt,
    color: "bg-blue-500",
    popular: true
  },
  {
    value: "CREDIT_CARD" as const,
    label: "Credit Card",
    description: "Visa, Mastercard, etc.",
    icon: CreditCard,
    color: "bg-purple-500",
    popular: false
  },
  {
    value: "DEBIT_CARD" as const,
    label: "Debit Card",
    description: "Bank debit card",
    icon: CreditCard,
    color: "bg-indigo-500",
    popular: false
  },
  {
    value: "MOBILE_PAYMENT" as const,
    label: "Mobile Payment",
    description: "Apple Pay, Google Pay",
    icon: Smartphone,
    color: "bg-orange-500",
    popular: true
  },
  {
    value: "BANK_TRANSFER" as const,
    label: "Bank Transfer",
    description: "Wire transfer",
    icon: Building2,
    color: "bg-gray-500",
    popular: false
  },
  {
    value: "CHEQUE" as const,
    label: "Cheque",
    description: "Bank cheque",
    icon: Check,
    color: "bg-teal-500",
    popular: false
  }
] as const

export type PaymentMethod = typeof PAYMENT_METHODS[number]["value"]

interface PaymentMethodSelectionProps {
  customer: POSCustomer | null
  cartTotal: number
  cartItemCount: number
  onPaymentMethodSelect: (paymentMethod: PaymentMethod) => void
  onBack: () => void
  isProcessing?: boolean
}

export function PaymentMethodSelection({
  customer,
  cartTotal,
  cartItemCount,
  onPaymentMethodSelect,
  onBack,
  isProcessing = false
}: PaymentMethodSelectionProps) {
  const [selectedMethod, setSelectedMethod] = React.useState<PaymentMethod | null>(null)

  const handleMethodSelect = (method: PaymentMethod) => {
    setSelectedMethod(method)
    // Small delay for visual feedback
    setTimeout(() => {
      onPaymentMethodSelect(method)
    }, 200)
  }

  // Popular methods first
  const popularMethods = PAYMENT_METHODS.filter(method => method.popular)
  const otherMethods = PAYMENT_METHODS.filter(method => !method.popular)

  return (
    <Dialog open={true}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={onBack}
                disabled={isProcessing}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <DialogTitle>Select Payment Method</DialogTitle>
            </div>
          </div>
          <DialogDescription>
            Choose how the customer will pay for this order
          </DialogDescription>
        </DialogHeader>

        {/* Order Summary */}
        <Card className="bg-gray-50 border-gray-200 mb-6">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm text-gray-600">
                {customer ? `Customer: ${customer.name || "Customer"}` : "Walk-in Customer"}
              </div>
              <Badge variant="secondary" className="text-xs">
                {cartItemCount} item{cartItemCount !== 1 ? 's' : ''}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold">Total Amount</span>
              <span className="text-2xl font-bold text-primary">
                ${cartTotal.toFixed(2)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Payment Methods */}
        <div className="flex-1 overflow-auto space-y-6">
          {/* Popular Methods */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
              <Badge variant="default" className="text-xs px-2 py-1">Popular</Badge>
              Most Used Payment Methods
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {popularMethods.map((method) => {
                const Icon = method.icon
                const isSelected = selectedMethod === method.value
                
                return (
                  <Card
                    key={method.value}
                    className={cn(
                      "cursor-pointer transition-all duration-200 hover:shadow-md border-2",
                      isSelected 
                        ? "border-primary bg-primary/5 shadow-md" 
                        : "border-gray-200 hover:border-gray-300",
                      isProcessing && "opacity-50 cursor-not-allowed"
                    )}
                    onClick={() => !isProcessing && handleMethodSelect(method.value)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-12 h-12 rounded-lg flex items-center justify-center",
                          method.color
                        )}>
                          <Icon className="h-6 w-6 text-white" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">
                            {method.label}
                          </h4>
                          <p className="text-sm text-gray-600">
                            {method.description}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="w-6 h-6 bg-primary rounded-full flex items-center justify-center">
                            <Check className="h-4 w-4 text-white" />
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>

          {/* Other Methods */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-3">
              Other Payment Methods
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {otherMethods.map((method) => {
                const Icon = method.icon
                const isSelected = selectedMethod === method.value
                
                return (
                  <Card
                    key={method.value}
                    className={cn(
                      "cursor-pointer transition-all duration-200 hover:shadow-md border-2",
                      isSelected 
                        ? "border-primary bg-primary/5 shadow-md" 
                        : "border-gray-200 hover:border-gray-300",
                      isProcessing && "opacity-50 cursor-not-allowed"
                    )}
                    onClick={() => !isProcessing && handleMethodSelect(method.value)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-lg flex items-center justify-center",
                          method.color
                        )}>
                          <Icon className="h-5 w-5 text-white" />
                        </div>
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900 text-sm">
                            {method.label}
                          </h4>
                          <p className="text-xs text-gray-600">
                            {method.description}
                          </p>
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center">
                            <Check className="h-3 w-3 text-white" />
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        </div>

        {/* Processing State */}
        {isProcessing && selectedMethod && (
          <Card className="border-blue-200 bg-blue-50 mt-4">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                <span className="text-blue-800 font-medium">
                  Processing {PAYMENT_METHODS.find(m => m.value === selectedMethod)?.label} payment...
                </span>
              </div>
            </CardContent>
          </Card>
        )}
      </DialogContent>
    </Dialog>
  )
}
