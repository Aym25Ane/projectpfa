"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { LocaleType, SellerDashboardDictionary } from "@/types"
import type { CustomerInfoSchema } from "../_lib/validations"
import type { CustomerInfo, CustomerWithHistory } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { lookupCustomerByPhone, previewOrderRoute } from "../_lib/actions"
import { customerInfoSchema } from "../_lib/validations"
import { CitySelector } from "./city-selector"

interface CustomerInfoFormProps {
  warehouseId?: number
  routeItems?: Array<{
    variantAssignmentId: number
    quantity: number
  }>
  onCustomerInfoComplete: (customerInfo: CustomerInfo) => void
  disabled?: boolean
  initialData?: CustomerInfo | null
  hideCitySelector?: boolean
  showDeliveryPreview?: boolean
  dictionary?: SellerDashboardDictionary["orders"]["create"]["customerForm"]
  locale?: LocaleType
}

export function CustomerInfoForm({
  warehouseId,
  routeItems = [],
  onCustomerInfoComplete,
  disabled = false,
  initialData = null,
  hideCitySelector = false,
  showDeliveryPreview = true,
  dictionary,
  locale,
}: CustomerInfoFormProps) {
  // State
  const [customer, setCustomer] = React.useState<CustomerWithHistory | null>(
    null
  )
  const [, setIsLookingUp] = React.useState(false)
  const [phoneInput, setPhoneInput] = React.useState("")
  const [currentDeliveryFee, setCurrentDeliveryFee] = React.useState<{
    fee: number
    deliveryFeeId?: number
    cityId?: number
    routedWarehouseId?: number
    routedWarehouseName?: string
    isLocal: boolean
    deliveryType: "LOCAL" | "INTER_CITY"
    pricingPolicyId?: number | null
    pricingSource?: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
  } | null>(null)

  const resolvedLocale = locale ?? "en"
  const labels = dictionary?.labels
  const placeholders = dictionary?.placeholders
  const statusDictionary = dictionary?.status as
    | (NonNullable<typeof dictionary>["status"] & {
        counts?: {
          pending?: string
          confirmed?: string
          inDelivery?: string
          delivered?: string
          returned?: string
        }
        returnReasonsLabel?: string
        risk?: {
          suggestedTitle?: string
        }
      })
    | undefined
  const statusCountsDictionary = statusDictionary?.counts
  const riskDictionary = statusDictionary?.risk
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

  // Reset city when warehouse changes
  React.useEffect(() => {
    // Clear city selection when warehouse changes (delivery company may be different)
    if (!initialData) {
      form.setValue("city", "")
      setCurrentDeliveryFee(null)
    }
  }, [warehouseId, form, initialData])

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
          cityId: initialData.cityId,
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
    async (selection: {
      city: string
      cityId: number
      baseFee: number | null
    }) => {
      const cityName = selection.city
      form.setValue("city", cityName)

      if (!cityName) {
        setCurrentDeliveryFee(null)
        return
      }

      if (selection.baseFee != null) {
        setCurrentDeliveryFee({
          fee: selection.baseFee,
          cityId: selection.cityId,
          isLocal: false,
          deliveryType: "INTER_CITY",
        })
      } else {
        setCurrentDeliveryFee(null)
      }

      try {
        const routeResult = await previewOrderRoute({
          destinationCityId: selection.cityId,
          preferredWarehouseId: warehouseId,
          sellerScoped: true,
          items: routeItems,
        })

        if (routeResult.success && routeResult.route) {
          setCurrentDeliveryFee({
            fee: routeResult.route.deliveryFeeAmount,
            deliveryFeeId: routeResult.route.deliveryFeeId,
            cityId: routeResult.route.destinationCityId,
            routedWarehouseId: routeResult.route.warehouseId,
            routedWarehouseName: routeResult.route.warehouseName,
            isLocal: routeResult.route.isLocal,
            deliveryType: routeResult.route.deliveryType,
            pricingPolicyId: routeResult.route.pricingPolicyId,
            pricingSource: routeResult.route.pricingSource,
          })
        } else {
          setCurrentDeliveryFee(null)
          toast.error(
            routeResult.error ??
              messagesDictionary?.noDeliveryFee ??
              "No delivery fee found for this city"
          )
        }
      } catch (error) {
        console.error("Error calculating delivery fee:", error)
        setCurrentDeliveryFee(null)
        toast.error(
          messagesDictionary?.calculateDeliveryFailed ??
            "Failed to calculate delivery fee"
        )
      }
    },
    [
      warehouseId,
      routeItems,
      form,
      messagesDictionary?.noDeliveryFee,
      messagesDictionary?.calculateDeliveryFailed,
    ]
  )

  React.useEffect(() => {
    const cityId = currentDeliveryFee?.cityId
    if (!cityId) return

    let cancelled = false

    const refreshRoute = async () => {
      const routeResult = await previewOrderRoute({
        destinationCityId: cityId,
        preferredWarehouseId: warehouseId,
        sellerScoped: true,
        items: routeItems,
      })

      if (cancelled) return

      if (routeResult.success && routeResult.route) {
        setCurrentDeliveryFee({
          fee: routeResult.route.deliveryFeeAmount,
          deliveryFeeId: routeResult.route.deliveryFeeId,
          cityId: routeResult.route.destinationCityId,
          routedWarehouseId: routeResult.route.warehouseId,
          routedWarehouseName: routeResult.route.warehouseName,
          isLocal: routeResult.route.isLocal,
          deliveryType: routeResult.route.deliveryType,
          pricingPolicyId: routeResult.route.pricingPolicyId,
          pricingSource: routeResult.route.pricingSource,
        })
      } else {
        setCurrentDeliveryFee(null)
      }
    }

    void refreshRoute()

    return () => {
      cancelled = true
    }
  }, [currentDeliveryFee?.cityId, warehouseId, routeItems])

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
    if (!watchedName || !watchedPhone || !watchedAddress) return

    onCustomerInfoCompleteRef.current({
      id: customer?.id && customer.id > 0 ? customer.id : undefined,
      name: watchedName,
      phone: watchedPhone,
      address: watchedAddress,
      city: watchedCity ?? "",
      cityId: currentDeliveryFee?.cityId,
      notes: "",
      deliveryFeeId: currentDeliveryFee?.deliveryFeeId,
      deliveryFee: currentDeliveryFee?.fee,
      routedWarehouseId: currentDeliveryFee?.routedWarehouseId,
      routedWarehouseName: currentDeliveryFee?.routedWarehouseName,
      routedDeliveryType: currentDeliveryFee?.deliveryType,
      routedIsLocal: currentDeliveryFee?.isLocal,
      pricingPolicyId: currentDeliveryFee?.pricingPolicyId,
      pricingSource: currentDeliveryFee?.pricingSource,
      riskDecision: customer?.riskDecision,
      riskReasons: customer?.riskReasons,
    })
  }, [
    watchedName,
    watchedPhone,
    watchedAddress,
    watchedCity,
    currentDeliveryFee,
    customer?.id,
    customer?.riskDecision,
    customer?.riskReasons,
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
                        type="tel"
                        inputMode="tel"
                        placeholder={
                          placeholders?.phone ?? "+212XXXXXXXXX or 0XXXXXXXXX"
                        }
                        disabled={disabled}
                        onChange={(e) => {
                          // Only allow digits, +, and spaces
                          const sanitized = e.target.value.replace(
                            /[^\d+\s]/g,
                            ""
                          )
                          field.onChange(sanitized)
                          handlePhoneInputChange(sanitized)
                        }}
                        dir="ltr"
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
                    <div className="flex flex-wrap items-center gap-2">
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
                          {customer.orderCountsByStatus && (
                            <>
                              <Badge variant="outline" className="text-xs">
                                {statusCountsDictionary?.pending ?? "Pending"}:{" "}
                                {customer.orderCountsByStatus.NOT_CONFIRMED +
                                  customer.orderCountsByStatus.FORCE_CONFIRMED}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {statusCountsDictionary?.confirmed ??
                                  "Confirmed"}
                                : {customer.orderCountsByStatus.CONFIRMED}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {statusCountsDictionary?.inDelivery ??
                                  "In delivery"}
                                : {customer.orderCountsByStatus.IN_DELIVERY}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {statusCountsDictionary?.delivered ??
                                  "Delivered"}
                                : {customer.orderCountsByStatus.COMPLETED}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {statusCountsDictionary?.returned ?? "Returned"}
                                : {customer.orderCountsByStatus.RETURNED}
                              </Badge>
                            </>
                          )}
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

                    {customer.returnedBreakdown &&
                      customer.returnedBreakdown.length > 0 && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          {statusDictionary?.returnReasonsLabel ??
                            "Return reasons"}
                          :{" "}
                          {customer.returnedBreakdown
                            .map((entry) => `${entry.status} (${entry.count})`)
                            .join(", ")}
                        </div>
                      )}

                    {customer.riskDecision === "FORCE_CONFIRMED" && (
                      <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-800">
                        <p className="font-medium">
                          {riskDictionary?.suggestedTitle ??
                            "Risk Flag: Force Confirmed suggested"}
                        </p>
                        {customer.riskReasons &&
                        customer.riskReasons.length > 0 ? (
                          <p className="mt-1">
                            {customer.riskReasons.join(" • ")}
                          </p>
                        ) : null}
                      </div>
                    )}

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
              {!hideCitySelector ? (
                <>
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>{labels?.city ?? "Delivery City"}</FormLabel>
                        <FormControl>
                          <CitySelector
                            warehouseId={warehouseId}
                            value={field.value}
                            onSelect={handleCitySelect}
                            disabled={disabled}
                            placeholder={
                              placeholders?.city ?? "Select delivery city"
                            }
                            searchPlaceholder={
                              citySelectorDictionary?.searchPlaceholder ??
                              "Search cities..."
                            }
                            noResultsText={
                              citySelectorDictionary?.empty ?? "No city found."
                            }
                            loadingText={
                              citySelectorDictionary?.loading ??
                              "Loading cities..."
                            }
                            scrollForMoreText={
                              citySelectorDictionary?.scrollForMore ??
                              "Scroll for more ({count} of {total})"
                            }
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Delivery Fee Display - Under City Field */}
                  {showDeliveryPreview &&
                    form.watch("city") &&
                    currentDeliveryFee && (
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
                                    {deliveryDictionary?.local ??
                                      "Local delivery"}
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
                              {currentDeliveryFee.routedWarehouseName ? (
                                <span className="text-xs ml-1 text-muted-foreground">
                                  {deliveryDictionary?.via ?? "via"}{" "}
                                  {currentDeliveryFee.routedWarehouseName}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <div className="text-right">
                            <Badge
                              variant={
                                currentDeliveryFee.isLocal
                                  ? "default"
                                  : "secondary"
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
                </>
              ) : null}
            </div>
          </div>
        </Form>
      </div>
    </div>
  )
}
