"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  Check, 
  ChevronsUpDown, 
} from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

import { lookupCustomerByPhone } from "../_lib/actions"
import { getDeliveryFeesForWarehouse, getAllDeliveryCities } from "../_lib/queries"
import { calculateDeliveryFee } from "../_lib/delivery-utils"
import type { CustomerInfoSchema } from "../_lib/validations"
import { customerInfoSchema } from "../_lib/validations"
import type {  CustomerInfo, CustomerWithHistory, DeliveryFeeInfo } from "../types"

interface CustomerInfoFormProps {
  warehouseId?: number
  onCustomerInfoComplete: (customerInfo: CustomerInfo) => void
  disabled?: boolean
  initialData?: CustomerInfo | null
}

export function CustomerInfoForm({
  warehouseId,
  onCustomerInfoComplete,
  disabled = false,
  initialData = null,
}: CustomerInfoFormProps) {
  // State
  const [customer, setCustomer] = React.useState<CustomerWithHistory | null>(null)
  const [, setDeliveryFees] = React.useState<DeliveryFeeInfo[]>([])
  const [availableCities, setAvailableCities] = React.useState<Array<{ city: string; totalFees: number }>>([])
  const [, setIsLookingUp] = React.useState(false)
  const [phoneInput, setPhoneInput] = React.useState("")
  const [cityOpen, setCityOpen] = React.useState(false)
  const [currentDeliveryFee, setCurrentDeliveryFee] = React.useState<{
    fee: number
    isLocal: boolean
    deliveryType: "LOCAL" | "INTER_CITY"
  } | null>(null)
  
  // Ref to track previous customer info to prevent infinite loops
  const previousCustomerInfoRef = React.useRef<CustomerInfo | null>(null)

  // Form
  const form = useForm<CustomerInfoSchema>({
    resolver: zodResolver(customerInfoSchema),
    defaultValues: {
      name: initialData?.name || "",
      phone: initialData?.phone || "",
      address: initialData?.address || "",
      city: initialData?.city || "",
    },
  })

  // Watch form values to trigger completion check
  const formValues = form.watch()

  // Load delivery fees and available cities when warehouse is selected
  React.useEffect(() => {
    if (!warehouseId) return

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
        toast.error("Failed to load delivery information")
      }
    }
    loadDeliveryData()
  }, [warehouseId])

  // Set initial data when provided
  React.useEffect(() => {
    if (initialData) {
      setPhoneInput(initialData.phone)
      // Create a customer object from initial data
      setCustomer({
        id: initialData.id || 0,
        name: initialData.name,
        phone: initialData.phone,
        isBlacklisted: false,
        totalOrders: 0,
        totalSpent: 0,
        recentOrders: []
      })
      
      // Reset form with initial values
      form.reset({
        name: initialData.name,
        phone: initialData.phone,
        address: initialData.address,
        city: initialData.city,
      })
    }
  }, [initialData, form])

  // Auto-lookup customer when phone number is entered (debounced)
  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (phoneInput.trim() && phoneInput.length >= 8) { // Minimum phone length
        handlePhoneLookup()
      } else if (!phoneInput.trim()) {
        // Clear customer data if phone is cleared
        setCustomer(null)
      }
    }, 1000) // 1 second delay

    return () => clearTimeout(timeoutId)
  }, [phoneInput])

  // Check if form is complete and notify parent
  React.useEffect(() => {
    const isComplete = formValues.name && 
                      formValues.phone && 
                      formValues.address && 
                      formValues.city

    // Only call onCustomerInfoComplete if form is complete and we have all required data
    if (isComplete && formValues.name && formValues.phone && formValues.address && formValues.city && warehouseId) {
      // Calculate delivery fee for the selected city and warehouse
      const calculateAndSetFee = async () => {
        try {
          const deliveryFeeResult = await calculateDeliveryFee(warehouseId, formValues.city)
          
          if (deliveryFeeResult) {
            setCurrentDeliveryFee({
              fee: deliveryFeeResult.fee,
              isLocal: deliveryFeeResult.isLocal,
              deliveryType: deliveryFeeResult.deliveryType
            })

            const customerData = {
              id: customer?.id,
              name: formValues.name,
              phone: formValues.phone,
              address: formValues.address,
              city: formValues.city,
              notes: "",
              deliveryFeeId: deliveryFeeResult.deliveryFeeId,
              deliveryFee: deliveryFeeResult.fee,
            }
            
            // Only update if the data has actually changed
            const previousData = previousCustomerInfoRef.current
            const dataChanged = !previousData || 
              previousData.name !== customerData.name ||
              previousData.phone !== customerData.phone ||
              previousData.address !== customerData.address ||
              previousData.city !== customerData.city ||
              previousData.deliveryFeeId !== customerData.deliveryFeeId
            
            if (dataChanged) {
              previousCustomerInfoRef.current = customerData
              onCustomerInfoComplete(customerData)
            }
          } else {
            setCurrentDeliveryFee(null)
            toast.error("No delivery fee found for this city")
          }
        } catch (error) {
          console.error("Error calculating delivery fee:", error)
          toast.error("Failed to calculate delivery fee")
        }
      }

      calculateAndSetFee()
    }
  }, [formValues, customer?.id, onCustomerInfoComplete, warehouseId])

  // Handle phone lookup
  const handlePhoneLookup = React.useCallback(async () => {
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
  }, [phoneInput, form])

  // Handle phone input change
  const handlePhoneInputChange = (value: string) => {
    setPhoneInput(value)
  }

  return (
    <div className="space-y-6">
      {/* Customer Form */}
      <div className="space-y-4">
        <Form {...form}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer Name</FormLabel>
                  <FormControl>
                    <Input 
                      {...field} 
                      placeholder="Enter full name" 
                      disabled={disabled}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-3">
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        placeholder="Enter phone number" 
                        disabled={disabled}
                        onChange={(e) => {
                          field.onChange(e.target.value)
                          handlePhoneInputChange(e.target.value)
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Customer Status Display - Under Phone Field */}
              {customer && (
                <Alert variant={customer.isBlacklisted ? "destructive" : "default"}>
                  <AlertDescription>
                    <div className="flex items-center gap-2">
                      {customer.isBlacklisted ? (
                        <>
                          <span className="font-medium">Blacklisted Customer:</span>
                          <span>{customer.name}</span>
                        </>
                      ) : (
                        <>
                          <span>{customer.name}</span>
                          <Badge variant="outline" className="text-xs">
                            {customer.totalOrders} orders
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            ${customer.totalSpent.toFixed(2)} spent
                          </Badge>
                        </>
                      )}
                    </div>
                    {customer.isBlacklisted && (
                      <div className="text-sm mt-1">
                        Reason: {customer.blacklistReason || 'No reason provided'}
                      </div>
                    )}
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Delivery Address</FormLabel>
                  <FormControl>
                    <Textarea 
                      {...field} 
                      placeholder="Enter delivery address" 
                      disabled={disabled}
                      rows={3}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-3">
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
                            disabled={disabled}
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
                              {availableCities.map((cityData) => (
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
                                    <Badge variant="outline" className="ml-2">
                                      {cityData.totalFees} rate{cityData.totalFees !== 1 ? 's' : ''}
                                    </Badge>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Delivery Fee Display - Under City Field */}
              {form.watch("city") && currentDeliveryFee && (
                <div className="rounded-lg border p-3 bg-muted/50">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium">Delivery to {form.watch("city")}</h4>
                      <p className="text-sm text-muted-foreground">
                        {currentDeliveryFee.isLocal ? (
                          <>
                            <span className="text-green-600 font-medium">Local delivery</span>
                            <span className="text-xs ml-1">(same city as warehouse)</span>
                          </>
                        ) : (
                          <span className="text-blue-600 font-medium">Inter-city delivery</span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant={currentDeliveryFee.isLocal ? "default" : "secondary"}>
                        {currentDeliveryFee.fee.toFixed(2)} DH
                      </Badge>
                      {currentDeliveryFee.isLocal && (
                        <p className="text-xs text-green-600 mt-1">Local rate applied</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Form>
      </div>
    </div>
  )
}
