"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Check, ChevronsUpDown } from "lucide-react"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { CustomerInfoSchema } from "../_lib/validations"
import type {
  CustomerInfo,
  CustomerWithHistory,
  DeliveryFeeInfo,
} from "../types"

import { cn, formatCurrency } from "@/lib/utils"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { lookupCustomerByPhone } from "../_lib/actions"
import { calculateDeliveryFee } from "../_lib/delivery-utils"
import {
  getAllDeliveryCities,
  getDeliveryFeesForWarehouse,
} from "../_lib/queries"
import { customerInfoSchema } from "../_lib/validations"

interface CustomerInfoFormProps {
  warehouseId?: number
  onCustomerInfoComplete: (customerInfo: CustomerInfo) => void
  disabled?: boolean
  initialData?: CustomerInfo | null
  dictionary?: SellerDashboardDictionary["orders"]["create"]["customerForm"]
  locale?: LocaleType
}

export function CustomerInfoForm({
  warehouseId,
  onCustomerInfoComplete,
  disabled = false,
  initialData = null,
  dictionary,
  locale,
}: CustomerInfoFormProps) {
  // State
  const [customer, setCustomer] = React.useState<CustomerWithHistory | null>(
    null
  )
  const [, setDeliveryFees] = React.useState<DeliveryFeeInfo[]>([])
  const [availableCities, setAvailableCities] = React.useState<
    Array<{ city: string; totalFees: number }>
  >([])
  const [, setIsLookingUp] = React.useState(false)
  const [phoneInput, setPhoneInput] = React.useState("")
  const [cityOpen, setCityOpen] = React.useState(false)
  const [currentDeliveryFee, setCurrentDeliveryFee] = React.useState<{
    fee: number
    deliveryFeeId?: number
    isLocal: boolean
    deliveryType: "LOCAL" | "INTER_CITY"
  } | null>(null)

  const resolvedLocale = locale ?? "en"
  const labels = dictionary?.labels
  const placeholders = dictionary?.placeholders
  const statusDictionary = dictionary?.status
  const citySelectorDictionary = dictionary?.citySelector
  const deliveryDictionary = dictionary?.delivery
  const messagesDictionary = dictionary?.messages

  const formatTemplate = React.useCallback(
    (template: string | undefined, values: Record<string, string | number>) => {
      if (!template) return undefined

      return Object.entries(values).reduce(
        (accumulator, [key, value]) =>
          accumulator.replace(new RegExp(`{${key}}`, "g"), String(value)),
        template
      )
    },
    []
  )

  // Stable callback ref for onCustomerInfoComplete
  const onCustomerInfoCompleteRef = React.useRef(onCustomerInfoComplete)
  React.useEffect(() => {
    onCustomerInfoCompleteRef.current = onCustomerInfoComplete
  }, [onCustomerInfoComplete])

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

  // Load delivery fees and available cities when warehouse is selected
  React.useEffect(() => {
    if (!warehouseId) return

    const loadDeliveryData = async () => {
      try {
        const [fees, cities] = await Promise.all([
          getDeliveryFeesForWarehouse(warehouseId),
          getAllDeliveryCities(),
        ])
        setDeliveryFees(fees)
        setAvailableCities(cities)
      } catch (error) {
        console.error("Failed to load delivery data:", error)
        toast.error(
          messagesDictionary?.loadDeliveryFailed ??
            "Failed to load delivery information"
        )
      }
    }
    loadDeliveryData()
  }, [warehouseId, messagesDictionary?.loadDeliveryFailed])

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
        recentOrders: [],
      })

      // Set delivery fee if available
      if (initialData.deliveryFee) {
        setCurrentDeliveryFee({
          fee: initialData.deliveryFee,
          deliveryFeeId: initialData.deliveryFeeId,
          isLocal: true, // We'll determine this properly later if needed
          deliveryType: "LOCAL", // Default for edit
        })
      }

      // Reset form with initial values
      form.reset({
        name: initialData.name,
        phone: initialData.phone,
        address: initialData.address,
        city: initialData.city,
      })
    }
  }, [initialData, form])

  // Handle city selection and delivery fee calculation
  const handleCitySelect = React.useCallback(
    async (cityName: string) => {
      form.setValue("city", cityName)

      if (warehouseId && cityName) {
        try {
          const deliveryFeeResult = await calculateDeliveryFee(
            warehouseId,
            cityName
          )

          if (deliveryFeeResult) {
            setCurrentDeliveryFee({
              fee: deliveryFeeResult.fee,
              deliveryFeeId: deliveryFeeResult.deliveryFeeId,
              isLocal: deliveryFeeResult.isLocal,
              deliveryType: deliveryFeeResult.deliveryType,
            })

            // Check if form is complete and notify parent
            const formData = form.getValues()
            if (
              formData.name &&
              formData.phone &&
              formData.address &&
              cityName
            ) {
              const customerData = {
                id: customer?.id,
                name: formData.name,
                phone: formData.phone,
                address: formData.address,
                city: cityName,
                notes: "",
                deliveryFeeId: deliveryFeeResult.deliveryFeeId,
                deliveryFee: deliveryFeeResult.fee,
              }
              onCustomerInfoCompleteRef.current(customerData)
            }
          } else {
            setCurrentDeliveryFee(null)
            toast.error(
              messagesDictionary?.noDeliveryFee ??
                "No delivery fee found for this city"
            )
          }
        } catch (error) {
          console.error("Error calculating delivery fee:", error)
          toast.error(
            messagesDictionary?.calculateDeliveryFailed ??
              "Failed to calculate delivery fee"
          )
        }
      }
    },
    [
      warehouseId,
      customer?.id,
      form,
      messagesDictionary?.noDeliveryFee,
      messagesDictionary?.calculateDeliveryFailed,
    ]
  )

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
          const reason = result.customer.blacklistReason
          const warningMessage = reason
            ? (formatTemplate(messagesDictionary?.lookupBlacklisted, {
                reason,
              }) ?? `Customer is blacklisted: ${reason}`)
            : (messagesDictionary?.lookupBlacklistedNoReason ??
              statusDictionary?.blacklisted ??
              "Customer is blacklisted")

          toast.warning(warningMessage)
        } else {
          toast.success(messagesDictionary?.lookupFound ?? "Customer found!")
        }
      } else {
        setCustomer(null)
        // Pre-fill phone number for new customer
        form.setValue("phone", phoneInput)
        toast.info(
          messagesDictionary?.lookupNew ??
            "New customer - please fill in details"
        )
      }
    } catch (error) {
      console.error("Failed to lookup customer:", error)
      toast.error(
        messagesDictionary?.lookupFailed ?? "Failed to lookup customer"
      )
    } finally {
      setIsLookingUp(false)
    }
  }, [
    phoneInput,
    form,
    formatTemplate,
    messagesDictionary?.lookupBlacklisted,
    messagesDictionary?.lookupBlacklistedNoReason,
    messagesDictionary?.lookupFound,
    messagesDictionary?.lookupNew,
    messagesDictionary?.lookupFailed,
    statusDictionary?.blacklisted,
  ])

  // Auto-lookup customer when phone number is entered (debounced)
  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (phoneInput.trim() && phoneInput.length >= 8) {
        // Minimum phone length
        handlePhoneLookup()
      } else if (!phoneInput.trim()) {
        // Clear customer data if phone is cleared
        setCustomer(null)
      }
    }, 1000) // 1 second delay

    return () => clearTimeout(timeoutId)
  }, [handlePhoneLookup, phoneInput])

  // Handle phone input change
  const handlePhoneInputChange = (value: string) => {
    setPhoneInput(value)
  }

  const [watchedName, watchedPhone, watchedAddress, watchedCity] = form.watch([
    "name",
    "phone",
    "address",
    "city",
  ])

  React.useEffect(() => {
    if (disabled) return

    if (
      watchedName &&
      watchedPhone &&
      watchedAddress &&
      watchedCity &&
      currentDeliveryFee &&
      typeof currentDeliveryFee.deliveryFeeId === "number"
    ) {
      onCustomerInfoCompleteRef.current({
        id: customer?.id,
        name: watchedName,
        phone: watchedPhone,
        address: watchedAddress,
        city: watchedCity,
        notes: "",
        deliveryFeeId: currentDeliveryFee.deliveryFeeId,
        deliveryFee: currentDeliveryFee.fee,
      })
    }
  }, [
    watchedName,
    watchedPhone,
    watchedAddress,
    watchedCity,
    currentDeliveryFee,
    customer?.id,
    disabled,
  ])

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
                  <FormLabel>{labels?.name ?? "Customer Name"}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={placeholders?.name ?? "Enter full name"}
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
                    <FormLabel>{labels?.phone ?? "Phone Number"}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={
                          placeholders?.phone ?? "Enter phone number"
                        }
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
                <Alert
                  variant={customer.isBlacklisted ? "destructive" : "default"}
                >
                  <AlertDescription>
                    <div className="flex items-center gap-2">
                      {customer.isBlacklisted ? (
                        <>
                          <span className="font-medium">
                            {statusDictionary?.blacklisted ??
                              "Blacklisted Customer:"}
                          </span>
                          <span>{customer.name}</span>
                        </>
                      ) : (
                        <>
                          <span>{customer.name}</span>
                          <Badge variant="outline" className="text-xs">
                            {formatTemplate(statusDictionary?.ordersBadge, {
                              count: customer.totalOrders,
                            }) ?? `${customer.totalOrders} orders`}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {formatTemplate(statusDictionary?.spentBadge, {
                              amount: formatCurrency(customer.totalSpent, {
                                locale: resolvedLocale,
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              }),
                            }) ?? `${customer.totalSpent.toFixed(2)} spent`}
                          </Badge>
                        </>
                      )}
                    </div>
                    {customer.isBlacklisted && (
                      <div className="text-sm mt-1">
                        {labels?.reason ?? "Reason:"}{" "}
                        {customer.blacklistReason ||
                          statusDictionary?.noReason ||
                          "No reason provided"}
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
                  <FormLabel>{labels?.address ?? "Delivery Address"}</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder={
                        placeholders?.address ?? "Enter delivery address"
                      }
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
                    <FormLabel>{labels?.city ?? "Delivery City"}</FormLabel>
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
                            {field.value ||
                              placeholders?.city ||
                              "Select delivery city"}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput
                            placeholder={
                              citySelectorDictionary?.searchPlaceholder ??
                              "Search cities..."
                            }
                          />
                          <CommandList>
                            <CommandEmpty>
                              {citySelectorDictionary?.empty ??
                                "No city found."}
                            </CommandEmpty>
                            <CommandGroup>
                              {availableCities.map((cityData) => (
                                <CommandItem
                                  key={cityData.city}
                                  value={cityData.city}
                                  onSelect={(currentValue) => {
                                    handleCitySelect(currentValue)
                                    setCityOpen(false)
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      field.value === cityData.city
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  <div className="flex items-center justify-between w-full">
                                    <span>{cityData.city}</span>
                                    <Badge variant="outline" className="ml-2">
                                      {cityData.totalFees} rate
                                      {cityData.totalFees !== 1 ? "s" : ""}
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
                      <h4 className="font-medium">
                        {formatTemplate(deliveryDictionary?.title, {
                          city: form.watch("city") ?? "",
                        }) ?? `Delivery to ${form.watch("city")}`}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {currentDeliveryFee.isLocal ? (
                          <>
                            <span className="text-green-600 font-medium">
                              {deliveryDictionary?.local ?? "Local delivery"}
                            </span>
                            <span className="text-xs ml-1">
                              {deliveryDictionary?.localHint ??
                                "(same city as warehouse)"}
                            </span>
                          </>
                        ) : (
                          <span className="text-blue-600 font-medium">
                            {deliveryDictionary?.intercity ??
                              "Inter-city delivery"}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge
                        variant={
                          currentDeliveryFee.isLocal ? "default" : "secondary"
                        }
                      >
                        {formatCurrency(currentDeliveryFee.fee, {
                          locale: resolvedLocale,
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </Badge>
                      {currentDeliveryFee.isLocal && (
                        <p className="text-xs text-green-600 mt-1">
                          {deliveryDictionary?.localNote ??
                            "Local rate applied"}
                        </p>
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
