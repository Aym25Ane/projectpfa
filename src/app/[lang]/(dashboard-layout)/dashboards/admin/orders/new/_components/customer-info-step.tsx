"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ArrowLeft, User, Phone, CreditCard, ShoppingCart, Check, ChevronsUpDown, AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { lookupCustomerByPhone, createOrder } from "../_lib/actions"
import { getDeliveryFeesForWarehouse, getAllDeliveryCities } from "../_lib/queries"
import { customerInfoSchema } from "../_lib/validations"
import type { CustomerInfoSchema } from "../_lib/validations"

import type { WarehouseForOrder, OrderCartItem, CustomerWithHistory, DeliveryFeeInfo } from "../types"
import { CustomerHistory } from "./customer-history"

interface CustomerInfoStepProps {
  warehouseId: number
  warehouse: WarehouseForOrder
}

export function CustomerInfoStep({ 
  warehouseId, 
  warehouse 
}: CustomerInfoStepProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  // State
  const [cartItems, setCartItems] = React.useState<OrderCartItem[]>([])
  const [customer, setCustomer] = React.useState<CustomerWithHistory | null>(null)
  const [deliveryFees, setDeliveryFees] = React.useState<DeliveryFeeInfo[]>([])
  const [availableCities, setAvailableCities] = React.useState<Array<{ city: string; totalFees: number }>>([])
  const [isLookingUp, setIsLookingUp] = React.useState(false)
  const [isCreatingOrder, setIsCreatingOrder] = React.useState(false)
  const [phoneInput, setPhoneInput] = React.useState("")
  const [cityOpen, setCityOpen] = React.useState(false)

  // Form
  const form = useForm<CustomerInfoSchema>({
    resolver: zodResolver(customerInfoSchema),
    defaultValues: {
      name: "",
      phone: "",
      address: "",
      city: "",
      notes: "",
    },
  })

  // Load cart items from session storage
  React.useEffect(() => {
    const storedItems = sessionStorage.getItem('orderCartItems')
    if (storedItems) {
      try {
        const items = JSON.parse(storedItems)
        setCartItems(items)
      } catch (error) {
        console.error("Failed to parse cart items:", error)
        router.push('/dashboards/admin/orders/new?step=2')
      }
    } else {
      router.push('/dashboards/admin/orders/new?step=2')
    }
  }, [router])

  // Load delivery fees and available cities
  React.useEffect(() => {
    const loadDeliveryData = async () => {
      try {
        const [fees, cities] = await Promise.all([
          getDeliveryFeesForWarehouse(warehouseId),
          getAllDeliveryCities()
        ])
        setDeliveryFees(fees)
        setAvailableCities(cities)
      } catch (error) {
        console.error("Failed to load delivery data:", error)
      }
    }
    loadDeliveryData()
  }, [warehouseId])

  // Calculate totals
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalValue = cartItems.reduce((sum, item) => sum + (item.sellingPrice * item.quantity), 0)
  const selectedCity = form.watch("city")
  const selectedDeliveryFee = deliveryFees.find(fee => fee.city === selectedCity)
  const finalPrice = totalValue + (selectedDeliveryFee?.fee || 0)

  // Handle phone lookup
  const handlePhoneLookup = async () => {
    if (!phoneInput.trim()) return

    setIsLookingUp(true)
    try {
      const result = await lookupCustomerByPhone(phoneInput)
      
      if (result.success && result.customer) {
        setCustomer(result.customer)
        // Pre-fill form with customer data
        form.setValue("name", result.customer.name)
        form.setValue("phone", result.customer.phone)
        
        // Show blacklist warning if applicable
        if (result.customer.isBlacklisted) {
          toast.warning(`Customer is blacklisted: ${result.customer.blacklistReason || 'No reason provided'}`)
        } else {
          toast.success("Customer found!")
        }
      } else {
        setCustomer(null)
        // Pre-fill phone number for new customer
        form.setValue("phone", phoneInput)
        toast.info("New customer - please fill in details")
      }
    } catch (error) {
      console.error("Failed to lookup customer:", error)
      toast.error("Failed to lookup customer")
    } finally {
      setIsLookingUp(false)
    }
  }

  // Handle form submission
  const onSubmit = async (data: CustomerInfoSchema) => {
    if (cartItems.length === 0) {
      toast.error("No items in cart")
      return
    }

    if (!selectedDeliveryFee) {
      toast.error("Please select a delivery city")
      return
    }

    setIsCreatingOrder(true)
    try {
      const orderData = {
        warehouseId,
        customerId: customer?.id,
        customerInfo: data,
        items: cartItems.map(item => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          warehouseStockId: item.warehouseStockId,
          quantity: item.quantity,
          sellingPrice: item.sellingPrice,
        })),
        deliveryFeeId: selectedDeliveryFee.id,
        paymentMethod: "CASH_ON_DELIVERY" as const, // Default to cash on delivery
        notes: data.notes,
      }

      const result = await createOrder(orderData)

      if (result.success) {
        // Clear cart from session storage
        sessionStorage.removeItem('orderCartItems')
        toast.success(result.message)
        router.push(`/dashboards/admin/orders/${result.orderId}`)
      } else {
        toast.error(result.error || "Failed to create order")
      }
    } catch (error) {
      console.error("Failed to create order:", error)
      toast.error("Failed to create order")
    } finally {
      setIsCreatingOrder(false)
    }
  }

  // Navigate to previous step
  const handlePreviousStep = () => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('step', '2')
    router.push(`?${params.toString()}`)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Customer Information
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Enter customer details and delivery information
          </p>
        </CardHeader>
      </Card>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Customer Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Phone Lookup */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="h-5 w-5" />
                Customer Lookup
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Enter phone number..."
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="flex-1"
                />
                <Button 
                  onClick={handlePhoneLookup}
                  disabled={!phoneInput.trim() || isLookingUp}
                >
                  {isLookingUp ? "Looking up..." : "Search"}
                </Button>
              </div>
              
              {customer && (
                <div className={cn(
                  "p-3 border rounded-lg",
                  customer.isBlacklisted 
                    ? "bg-red-50 border-red-200" 
                    : "bg-green-50 border-green-200"
                )}>
                  <div className="flex items-center gap-2">
                    {customer.isBlacklisted ? (
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    ) : (
                      <User className="h-4 w-4 text-green-600" />
                    )}
                    <span className={cn(
                      "font-medium",
                      customer.isBlacklisted ? "text-red-800" : "text-green-800"
                    )}>
                      {customer.isBlacklisted ? "Blacklisted Customer:" : "Existing Customer:"} {customer.name}
                    </span>
                  </div>
                  <div className={cn(
                    "text-sm mt-1",
                    customer.isBlacklisted ? "text-red-700" : "text-green-700"
                  )}>
                    {customer.isBlacklisted ? (
                      <>Reason: {customer.blacklistReason || 'No reason provided'}</>
                    ) : (
                      <>{customer.totalOrders} orders • Total spent: ${customer.totalSpent.toFixed(2)}</>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Customer Form */}
          <Card>
            <CardHeader>
              <CardTitle>Customer Details</CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Customer Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Enter full name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Enter phone number" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Delivery Address</FormLabel>
                        <FormControl>
                          <Textarea {...field} placeholder="Enter delivery address" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Delivery City</FormLabel>
                        <Popover open={cityOpen} onOpenChange={setCityOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                aria-expanded={cityOpen}
                                className={cn(
                                  "justify-between",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value || "Select delivery city"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-full p-0">
                            <Command>
                              <CommandInput placeholder="Search cities..." />
                              <CommandList>
                                <CommandEmpty>No city found.</CommandEmpty>
                                <CommandGroup>
                                  {availableCities.map((cityData) => {
                                    const cityFees = deliveryFees.filter(fee => fee.city === cityData.city)
                                    const warehouseFee = cityFees.find(fee => fee.warehouseId === warehouseId)
                                    const defaultFee = cityFees.find(fee => fee.isDefault)
                                    const applicableFee = warehouseFee || defaultFee
                                    
                                    return (
                                      <CommandItem
                                        key={cityData.city}
                                        value={cityData.city}
                                        onSelect={(currentValue) => {
                                          field.onChange(currentValue)
                                          setCityOpen(false)
                                        }}
                                      >
                                        <Check
                                          className={cn(
                                            "mr-2 h-4 w-4",
                                            field.value === cityData.city ? "opacity-100" : "opacity-0"
                                          )}
                                        />
                                        <div className="flex items-center justify-between w-full">
                                          <span>{cityData.city}</span>
                                          {applicableFee && (
                                            <Badge variant="outline" className="ml-2">
                                              ${applicableFee.fee.toFixed(2)}
                                            </Badge>
                                          )}
                                        </div>
                                      </CommandItem>
                                    )
                                  })}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Order Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea {...field} placeholder="Any special instructions..." />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Customer History */}
          {customer && (
            <CustomerHistory customer={customer} />
          )}
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <Card className="sticky top-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Order Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Items ({totalItems}):</span>
                  <span>${totalValue.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Delivery Fee:</span>
                  <span>
                    {selectedDeliveryFee 
                      ? `$${selectedDeliveryFee.fee.toFixed(2)}` 
                      : "Select city"
                    }
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between font-medium">
                  <span>Total:</span>
                  <span>${finalPrice.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  <strong>Warehouse:</strong> {warehouse.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong>Payment:</strong> Cash on Delivery
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Navigation */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <Button 
              variant="outline" 
              onClick={handlePreviousStep}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Products
            </Button>

            <Button 
              onClick={form.handleSubmit(onSubmit)}
              disabled={isCreatingOrder || cartItems.length === 0}
              className="flex items-center gap-2"
            >
              {isCreatingOrder ? (
                "Creating Order..."
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  Create Order (${finalPrice.toFixed(2)})
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
