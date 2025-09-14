"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { User, Phone, UserPlus, Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { searchCustomer, createCustomer } from "../_lib/actions"
import type { POSCustomer } from "../types"

interface CustomerFormProps {
  onSubmit: (customer: POSCustomer) => void
  onSkip?: () => void
  onCancel: () => void
  isLoading?: boolean
}

export function CustomerForm({ onSubmit, onSkip, onCancel, isLoading = false }: CustomerFormProps) {
  const [phone, setPhone] = React.useState("")
  const [name, setName] = React.useState("")
  const [isSearching, setIsSearching] = React.useState(false)
  const [existingCustomer, setExistingCustomer] = React.useState<POSCustomer | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [showNewCustomerForm, setShowNewCustomerForm] = React.useState(false)

  // Phone validation
  const isValidPhone = React.useMemo(() => {
    // Basic phone validation - adjust regex based on your requirements
    const phoneRegex = /^[\+]?[\d\s\-\(\)]{8,15}$/
    return phoneRegex.test(phone.trim())
  }, [phone])

  // Search for existing customer by phone
  const handleCustomerSearch = React.useCallback(async () => {
    if (!isValidPhone) return

    setIsSearching(true)
    setError(null)
    setExistingCustomer(null)

    try {
      const result = await searchCustomer(phone.trim())
      
      if (!result.success) {
        setError(result.error || "Failed to search customer")
        return
      }

      if (result.data) {
        // Customer found
        setExistingCustomer({
          id: result.data.id,
          phone: result.data.phone,
          name: result.data.name || undefined,
          orderCount: result.data.orderCount
        })
      } else {
        // Customer not found - show new customer form
        setShowNewCustomerForm(true)
      }
    } catch (err) {
      console.error('Customer search error:', err)
      setError("Failed to search for customer. Please try again.")
    } finally {
      setIsSearching(false)
    }
  }, [phone, isValidPhone])

  // Handle form submission
  const handleSubmit = React.useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!isValidPhone) {
      setError("Please enter a valid phone number")
      return
    }

    if (existingCustomer) {
      // Use existing customer
      onSubmit(existingCustomer)
    } else if (showNewCustomerForm) {
      // Create new customer
      try {
        const result = await createCustomer({
          phone: phone.trim(),
          name: name.trim() || undefined
        })
        
        if (!result.success) {
          setError(result.error || "Failed to create customer")
          return
        }

        // Use the newly created customer
        onSubmit({
          id: result.data!.id,
          phone: result.data!.phone,
          name: result.data!.name || undefined
        })
      } catch (_err) {
        setError("Failed to create customer. Please try again.")
      }
    } else {
      // Search for customer first
      handleCustomerSearch()
    }
  }, [phone, name, isValidPhone, existingCustomer, showNewCustomerForm, onSubmit, handleCustomerSearch])

  // Handle skip customer info
  const handleSkip = React.useCallback(() => {
    // Use walk-in customer as default with 000... format
    if (onSkip) {
      onSkip()
    }
  }, [onSkip])

  // Reset form when phone changes
  React.useEffect(() => {
    setExistingCustomer(null)
    setShowNewCustomerForm(false)
    setError(null)
  }, [phone])

  return (
    <Dialog open={true} onOpenChange={onCancel}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Customer Information
          </DialogTitle>
          <DialogDescription>
            Enter customer phone number for loyalty benefits and order tracking
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Phone Input */}
          <div className="space-y-2">
            <Label htmlFor="phone" className="text-base font-medium">
              Phone Number
            </Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                id="phone"
                type="tel"
                placeholder="Enter phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={cn(
                  "pl-10 h-12 text-base",
                  phone && !isValidPhone && "border-red-300 focus-visible:ring-red-500",
                  phone && isValidPhone && "border-green-300 focus-visible:ring-green-500"
                )}
                disabled={isLoading}
              />
              {phone && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {isValidPhone ? (
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-500" />
                  )}
                </div>
              )}
            </div>
            {phone && !isValidPhone && (
              <p className="text-sm text-red-600">
                Please enter a valid phone number
              </p>
            )}
          </div>

          {/* Search Results */}
          {isSearching && (
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  <span className="text-blue-800">Searching for existing customer...</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Existing Customer Found */}
          {existingCustomer && (
            <Card className="border-green-200 bg-green-50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="font-medium text-green-800">
                        {existingCustomer.name || "Customer Found"}
                      </p>
                      <p className="text-sm text-green-600">
                        {existingCustomer.phone}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="bg-green-100 text-green-800">
                    Existing Customer
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {/* New Customer Form */}
          {showNewCustomerForm && !existingCustomer && (
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-blue-600" />
                  <span className="font-medium text-blue-800">New Customer</span>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-medium">
                    Customer Name (Optional)
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter customer name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10"
                    disabled={isLoading}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {/* Error Message */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Actions */}
          <div className="space-y-3">
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isLoading || isSearching}
                className="flex-1 h-12"
              >
                Cancel
              </Button>
              
              <Button
                type="submit"
                disabled={!isValidPhone || isLoading || isSearching}
                className="flex-1 h-12"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : existingCustomer ? (
                  "Continue with Customer"
                ) : showNewCustomerForm ? (
                  "Create & Continue"
                ) : (
                  "Search Customer"
                )}
              </Button>
            </div>

            {/* Skip Option */}
            <Button
              type="button"
              variant="ghost"
              onClick={handleSkip}
              disabled={isLoading || isSearching}
              className="w-full h-10 text-gray-600 hover:text-gray-800"
            >
              Skip - Continue as Walk-in Customer
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
