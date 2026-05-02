"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import type { PaymentMethod, PaymentStatus } from "@prisma/client"
import {
  createOrder,
  createSplitOrders,
  previewOrderRoute,
  previewSplitOrderPlan,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions"
import { editOrderGroup } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions"
import {
  getAdminRoutableProductsForOrder,
  getCategoriesForOrder,
  getSellerRoutableProductsForOrder,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries"
import { getProductVariantStock } from "@/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/queries"
import {
  CheckCircle2,
  ChevronDown,
  Eye,
  Loader2,
  MapPin,
  Package,
  ShoppingCart,
  User,
} from "lucide-react"

import type {
  CustomerInfo,
  OrderCartItem,
} from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/types"
import type {
  AdminDashboardDictionary,
  LocaleType,
  SellerDashboardDictionary,
} from "@/types"

import { isSplitOrderSuggestionEnabled as isSplitOrderSuggestionFeatureEnabled } from "@/lib/feature-flags"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { cn, formatCurrency } from "@/lib/utils"
import {
  buildVariantMatrix,
  resolveVariantColorHex,
} from "@/lib/variant-display"

import { useDebounce } from "@/hooks/use-debounce"
import { toast } from "@/hooks/use-toast"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { CitySelector } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector"
import { CustomerInfoForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form"
import { OrderCartTable } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-cart-table"
import { OrderNotesForm } from "@/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-notes-form"

type VariantMatrixEntry = RoutableVariant & {
  sizeSortOrder?: number | null
  colorHex?: string | null
}

type SellerOrderCreateDictionary = SellerDashboardDictionary["orders"]["create"]
type SellerOrderEditDictionary = SellerDashboardDictionary["orders"]["edit"]
type AdminOrderCreateDictionary = AdminDashboardDictionary["orders"]["create"]
type AdminOrderEditDictionary = AdminDashboardDictionary["orders"]["edit"]
type OrderCreateDictionary = SellerOrderCreateDictionary | AdminOrderCreateDictionary
type OrderEditDictionary = SellerOrderEditDictionary | AdminOrderEditDictionary

export interface SellerSplitOrderEditConfig {
  splitGroupId: string
  sellerId: string
  sourceOrderId: number
  sourceOrderNumber: string
  orderCount: number
  originalWarehouseIds: number[]
  stockCredits: Array<{
    warehouseId: number
    variantAssignmentId: number
    quantity: number
  }>
  paymentMethod: PaymentMethod
  paymentStatus: PaymentStatus
  initialStatus: "NOT_CONFIRMED" | "FORCE_CONFIRMED" | "CONFIRMED"
  initialCustomerInfo: CustomerInfo
  initialRouteContext: Pick<RouteContext, "city" | "cityId"> | null
  initialCartItems: OrderCartItem[]
  initialNotes: string
  warnings: {
    mixedStatuses: boolean
    mixedAddresses: boolean
    mixedCities: boolean
    mixedNotes: boolean
    mixedPrices: boolean
  }
  siblingOrders: Array<{
    id: number
    orderNumber: string
    warehouseName: string
  }>
}

interface SellerOrderCreationProps {
  context?: "seller" | "admin"
  dictionary?: OrderCreateDictionary
  editDictionary?: OrderEditDictionary
  locale: LocaleType
  splitOrderEdit?: SellerSplitOrderEditConfig
  redirectUrl?: string
}

type RouteContext = {
  city: string
  cityId?: number
  estimatedDeliveryFee?: number | null
  deliveryFeeId?: number
  deliveryFee?: number
  routedWarehouseId?: number
  routedWarehouseName?: string
  routedDeliveryType?: "LOCAL" | "INTER_CITY"
  routedIsLocal?: boolean
  pricingPolicyId?: number | null
  pricingSource?: "CITY_POLICY" | "CITY_WAREHOUSE_OVERRIDE"
}

type SplitPlanContext = {
  destinationCityId: number
  destinationCityName: string
  splitCount: number
  totalDeliveryFee: number
  totalItemsSubtotal: number | null
  grandTotal: number | null
  orders: Array<{
    warehouseId: number
    warehouseName: string
    deliveryFeeAmount: number
    itemCount: number
    itemsSubtotal: number | null
    orderTotal: number | null
    items: Array<{
      variantAssignmentId: number
      quantity: number
      sellingPrice: number | null
      lineTotal: number | null
    }>
  }>
}

type RoutableVariant = {
  variantAssignmentId: number
  variantName: string
  colorName?: string
  sizeName?: string
  customType?: string
  customValue?: string
  sizeSortOrder?: number | null
  colorHex?: string | null
  quantity?: number
  reservedQuantity?: number
  availableQuantity: number
}

type RoutableProduct = {
  id: number
  name: string
  code: string
  image?: string
  categoryName?: string
  sellingPrice: number
  totalQuantity?: number
  availableQuantity: number
  reservedQuantity?: number
  variantCount?: number
  variants: RoutableVariant[]
}

export function SellerOrderCreation({
  context = "seller",
  dictionary,
  editDictionary,
  locale,
  splitOrderEdit,
  redirectUrl,
}: SellerOrderCreationProps) {
  const router = useRouter()
  const isSplitEditMode = Boolean(splitOrderEdit)
  const isAdmin = context === "admin"

  const [baseCustomerInfo, setBaseCustomerInfo] =
    React.useState<CustomerInfo | null>(
      () => splitOrderEdit?.initialCustomerInfo ?? null
    )
  const [routeContext, setRouteContext] = React.useState<RouteContext | null>(
    () => splitOrderEdit?.initialRouteContext ?? null
  )
  const [cartItems, setCartItems] = React.useState<OrderCartItem[]>(
    () => splitOrderEdit?.initialCartItems ?? []
  )
  const [orderNotes, setOrderNotes] = React.useState(
    splitOrderEdit?.initialNotes ?? ""
  )
  const editAvailableCreditByVariant = React.useMemo(() => {
    const credits = new Map<number, number>()

    for (const credit of splitOrderEdit?.stockCredits ?? []) {
      credits.set(
        credit.variantAssignmentId,
        (credits.get(credit.variantAssignmentId) ?? 0) + credit.quantity
      )
    }

    return credits
  }, [splitOrderEdit?.stockCredits])
  const getEditStockCreditForVariant = React.useCallback(
    (variantAssignmentId: number) =>
      isSplitEditMode
        ? editAvailableCreditByVariant.get(variantAssignmentId) ?? 0
        : 0,
    [editAvailableCreditByVariant, isSplitEditMode]
  )
  const getEffectiveVariantAvailability = React.useCallback(
    (variant: Pick<RoutableVariant, "variantAssignmentId" | "availableQuantity">) =>
      Math.max(
        variant.availableQuantity +
          getEditStockCreditForVariant(variant.variantAssignmentId),
        0
      ),
    [getEditStockCreditForVariant]
  )
  const [isConfirmed, setIsConfirmed] = React.useState(
    splitOrderEdit?.initialStatus === "CONFIRMED"
  )
  const [hasForceConfirmRisk, setHasForceConfirmRisk] = React.useState(
    splitOrderEdit?.initialStatus === "FORCE_CONFIRMED"
  )
  const [useForceConfirmed, setUseForceConfirmed] = React.useState(
    splitOrderEdit?.initialStatus === "FORCE_CONFIRMED"
  )
  const [forceReasons, setForceReasons] = React.useState<string[]>([])
  const [isCreatingOrder, setIsCreatingOrder] = React.useState(false)
  const [isCreatingSplitOrders, setIsCreatingSplitOrders] =
    React.useState(false)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false)
  const [isSplitDialogOpen, setIsSplitDialogOpen] = React.useState(false)
  const [isRoutingForCreate, setIsRoutingForCreate] = React.useState(false)
  const [isRouteLoading, setIsRouteLoading] = React.useState(false)
  const [isSplitPreviewLoading, setIsSplitPreviewLoading] =
    React.useState(false)
  const [splitPlan, setSplitPlan] = React.useState<SplitPlanContext | null>(
    null
  )
  const [cartValidationErrors, setCartValidationErrors] = React.useState<
    string[]
  >([])

  const [productSearch, setProductSearch] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState("")
  const [productPage, setProductPage] = React.useState(1)
  const [products, setProducts] = React.useState<RoutableProduct[]>([])
  const [categories, setCategories] = React.useState<
    Array<{ id: number; name: string; slug: string }>
  >([])
  const [hasMoreProducts, setHasMoreProducts] = React.useState(false)
  const [isProductsLoading, setIsProductsLoading] = React.useState(false)
  const [isLoadingMoreProducts, setIsLoadingMoreProducts] =
    React.useState(false)
  const [addingVariantIds, setAddingVariantIds] = React.useState<number[]>([])
  const [selectedProductId, setSelectedProductId] = React.useState<
    number | null
  >(null)
  const [isProductDialogOpen, setIsProductDialogOpen] = React.useState(false)

  const [isCustomerOpen, setIsCustomerOpen] = React.useState(true)
  const productsRef = React.useRef<HTMLDivElement>(null)
  const postCitySectionRef = React.useRef<HTMLElement>(null)
  const hasInitializedSplitEditStatusRef = React.useRef(false)
  const initialSplitEditStatus = splitOrderEdit?.initialStatus ?? null
  const customerFormInitialDataRef = React.useRef<CustomerInfo | null>(
    splitOrderEdit
      ? {
          ...splitOrderEdit.initialCustomerInfo,
          city: "",
        }
      : null
  )
  const debouncedProductSearch = useDebounce(productSearch, 300)

  const localizedOrdersPath = React.useMemo(
    () =>
      redirectUrl
        ? ensureLocalizedPathname(redirectUrl, locale)
        : ensureLocalizedPathname("/dashboards/seller/orders/new-orders", locale),
    [locale, redirectUrl]
  )

  const formatAmount = React.useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      formatCurrency(value, {
        locale,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        ...options,
      }),
    [locale]
  )

  const formatNumber = React.useCallback(
    (value: number) => new Intl.NumberFormat(locale).format(value),
    [locale]
  )

  const stepsDictionary = dictionary?.steps
  const summaryDictionary = dictionary?.summary
  const totalsDictionary = summaryDictionary?.totals
  const profitDictionary = summaryDictionary?.profit
  const buttonsDictionary = dictionary?.buttons
  const dialogsDictionary = dictionary?.dialogs
  const toastsDictionary = dictionary?.toasts
  const customerFormDictionary = dictionary?.customerForm
  const cartTableDictionary = dictionary?.cartTable
  const notesFormDictionary = dictionary?.notesForm
  const forceConfirmDictionary = dictionary?.forceConfirm
  const productSelectionDictionary = dictionary?.productSelection
  const productDialogDictionary = dictionary?.productDialog
  const splitGroupDictionary = editDictionary?.splitGroup

  const isBaseCustomerInfoComplete = !!(
    baseCustomerInfo &&
    baseCustomerInfo.name &&
    baseCustomerInfo.phone &&
    baseCustomerInfo.address
  )

  const hasRoute = Boolean(routeContext?.routedWarehouseId)
  const deliveryFee = hasRoute ? (routeContext?.deliveryFee ?? 0) : 0
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const totalCostPrice = cartItems.reduce(
    (sum, item) => sum + item.sellingPrice * item.quantity,
    0
  )
  const totalSellingPrice = cartItems.reduce(
    (sum, item) => sum + item.customPrice * item.quantity,
    0
  )
  const orderGrandTotal = totalSellingPrice
  const sellerProfit = totalSellingPrice - totalCostPrice - deliveryFee

  const routeItems = React.useMemo(
    () =>
      cartItems.map((item) => ({
        variantAssignmentId: item.variantAssignmentId,
        quantity: item.quantity,
      })),
    [cartItems]
  )

  const selectedCityId = routeContext?.cityId

  const canShowProducts = isBaseCustomerInfoComplete
  const canCreateOrder = Boolean(
    baseCustomerInfo &&
      selectedCityId &&
      cartItems.length > 0
  )
  const splitOrderSuggestionEnabled =
    isSplitEditMode || isSplitOrderSuggestionFeatureEnabled()

  const formatItemsBadge = (count: number) => {
    const badgeDict = dictionary?.steps?.products?.itemsBadge
    const template =
      count === 1
        ? (badgeDict?.singular ?? badgeDict?.plural)
        : (badgeDict?.plural ?? badgeDict?.singular)
    return template?.replace("{count}", count.toString()) ?? `${count} items`
  }

  const formatTemplate = (
    template: string | undefined,
    values: Record<string, string>
  ) => {
    if (!template) return undefined
    return Object.entries(values).reduce(
      (acc, [key, value]) => acc.replace(new RegExp(`{${key}}`, "g"), value),
      template
    )
  }

  React.useEffect(() => {
    if (canShowProducts && isCustomerOpen) {
      setTimeout(() => {
        productsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }, 120)
    }
  }, [canShowProducts, isCustomerOpen])

  React.useEffect(() => {
    if (!selectedCityId || cartItems.length === 0) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      postCitySectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    }, 150)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [selectedCityId, cartItems.length])

  React.useEffect(() => {
    let cancelled = false

    const loadCategories = async () => {
      try {
        const result = await getCategoriesForOrder()
        if (!cancelled) {
          setCategories(result)
        }
      } catch (error) {
        console.error("Failed to load categories:", error)
      }
    }

    void loadCategories()

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    setProductPage(1)
  }, [debouncedProductSearch, selectedCategory])

  React.useEffect(() => {
    if (!canShowProducts) {
      setProducts([])
      setHasMoreProducts(false)
      return
    }

    let cancelled = false

    const loadProducts = async () => {
      const isInitialPage = productPage === 1
      if (isInitialPage) {
        setIsProductsLoading(true)
      } else {
        setIsLoadingMoreProducts(true)
      }

      try {
        const shouldUseSellerScopedProducts =
          !isAdmin || Boolean(splitOrderEdit?.sellerId)

        const result = shouldUseSellerScopedProducts
          ? await getSellerRoutableProductsForOrder({
              sellerId: splitOrderEdit?.sellerId,
              search: debouncedProductSearch,
              category: selectedCategory,
              page: productPage,
              limit: 4,
            })
          : await getAdminRoutableProductsForOrder({
              search: debouncedProductSearch,
              category: selectedCategory,
              page: productPage,
              limit: 4,
            })

        if (cancelled) return

        if (isInitialPage) {
          setProducts(result.products as RoutableProduct[])
        } else {
          setProducts((prev) => {
            const existingIds = new Set(prev.map((product) => product.id))
            const nextProducts = (result.products as RoutableProduct[]).filter(
              (product) => !existingIds.has(product.id)
            )
            return [...prev, ...nextProducts]
          })
        }

        setHasMoreProducts(
          result.pagination.page < result.pagination.totalPages
        )
      } catch (error) {
        console.error("Failed to load products:", error)
        toast({
          title:
            toastsDictionary?.loadProductsFailed?.title ??
            "Failed to load products",
          description:
            toastsDictionary?.loadProductsFailed?.description ??
            "Please try again.",
          variant: "destructive",
        })
      } finally {
        if (!cancelled) {
          setIsProductsLoading(false)
          setIsLoadingMoreProducts(false)
        }
      }
    }

    void loadProducts()

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canShowProducts,
    debouncedProductSearch,
    selectedCategory,
    productPage,
    isAdmin,
    splitOrderEdit?.sellerId,
  ])

  const handleBaseCustomerInfoComplete = React.useCallback(
    (info: CustomerInfo) => {
      setBaseCustomerInfo((previous) => {
        const merged = {
          ...previous,
          ...info,
        }

        return {
          ...merged,
          city: previous?.city ?? "",
        }
      })

      const effectiveRiskDecision =
        info.riskDecision ?? baseCustomerInfo?.riskDecision ?? "NORMAL"
      const effectiveRiskReasons =
        info.riskReasons ?? baseCustomerInfo?.riskReasons ?? []

      const isForce = effectiveRiskDecision === "FORCE_CONFIRMED"
      const shouldPreserveForceStatus =
        isSplitEditMode && initialSplitEditStatus === "FORCE_CONFIRMED"
      setHasForceConfirmRisk(isForce || shouldPreserveForceStatus)
      setForceReasons(effectiveRiskReasons)

      if (isSplitEditMode && !hasInitializedSplitEditStatusRef.current) {
        hasInitializedSplitEditStatusRef.current = true

        if (isForce || shouldPreserveForceStatus) {
          setUseForceConfirmed(true)
          setIsConfirmed(false)
        } else {
          setUseForceConfirmed(false)
          setIsConfirmed(initialSplitEditStatus === "CONFIRMED")
        }

        return
      }

      if (isSplitEditMode) {
        if (isForce) {
          setUseForceConfirmed(true)
          setIsConfirmed(false)
        }

        return
      }

      setUseForceConfirmed(isForce)
      setIsConfirmed(false)
    },
    [
      baseCustomerInfo?.riskDecision,
      baseCustomerInfo?.riskReasons,
      initialSplitEditStatus,
      isSplitEditMode,
    ]
  )

  const handleCitySelect = React.useCallback(
    async (cityId: number, cityName: string, baseFee?: number | null) => {
      setRouteContext({
        city: cityName,
        cityId,
        estimatedDeliveryFee: baseFee ?? null,
      })
      setSplitPlan(null)
      setIsSplitDialogOpen(false)

      if (isAdmin) {
        setIsRouteLoading(true)
        try {
          const result = await previewOrderRoute({
            destinationCityId: cityId,
            allowedWarehouseIds: splitOrderEdit?.originalWarehouseIds,
            sellerScoped: true,
            stockCredits: splitOrderEdit?.stockCredits,
            items: routeItems.length > 0 ? routeItems : [],
          })

          if (result.success && result.route) {
            setRouteContext({
              city: cityName,
              cityId,
              estimatedDeliveryFee: result.route.deliveryFeeAmount,
              deliveryFeeId: result.route.deliveryFeeId,
              deliveryFee: result.route.deliveryFeeAmount,
              routedWarehouseId: result.route.warehouseId,
              routedWarehouseName: result.route.warehouseName,
              routedDeliveryType: result.route.deliveryType,
              routedIsLocal: result.route.isLocal,
              pricingPolicyId: result.route.pricingPolicyId,
              pricingSource: result.route.pricingSource,
            })
          }
        } catch {
          // Routing will be retried at order creation time
        } finally {
          setIsRouteLoading(false)
        }
      }
    },
    [
      isAdmin,
      routeItems,
      splitOrderEdit?.originalWarehouseIds,
      splitOrderEdit?.stockCredits,
    ]
  )

  const getVariantLabel = (variant: RoutableVariant) => {
    const parts = [
      variant.colorName,
      variant.sizeName,
      variant.customType && variant.customValue
        ? `${variant.customType}: ${variant.customValue}`
        : undefined,
    ].filter(Boolean)

    if (parts.length) {
      return parts.join(" / ")
    }

    return variant.variantName
  }

  const handleAddVariantToCart = (
    product: RoutableProduct,
    variant: RoutableVariant
  ) => {
    const totals = {
      quantity: Math.max(variant.quantity ?? 0, 0),
      reserved: Math.max(variant.reservedQuantity ?? 0, 0),
      available: getEffectiveVariantAvailability(variant),
    }

    if (totals.available <= 0) {
      toast({
        title: toastsDictionary?.outOfStock?.title ?? "Out of stock",
        description:
          toastsDictionary?.outOfStock?.description ??
          "No available variant to add.",
        variant: "destructive",
      })
      return
    }

    setCartItems((previous) => {
      const existingIndex = previous.findIndex(
        (item) => item.variantAssignmentId === variant.variantAssignmentId
      )

      if (existingIndex >= 0) {
        const existingItem = previous[existingIndex]
        if (existingItem.quantity >= totals.available) {
          toast({
            title: "Stock updated",
            description: `Maximum available quantity reached (${formatNumber(totals.available)}).`,
            variant: "destructive",
          })
          return previous
        }

        const updated = [...previous]
        updated[existingIndex] = {
          ...existingItem,
          quantity: existingItem.quantity + 1,
          availableStock: totals.available,
        }
        return updated
      }

      return [
        ...previous,
        {
          id: `${variant.variantAssignmentId}-${Date.now()}`,
          productId: product.id,
          variantAssignmentId: variant.variantAssignmentId,
          warehouseStockId: 0,
          productName: product.name,
          variantDetails: getVariantLabel(variant),
          productCode: product.code,
          buyPrice: product.sellingPrice,
          sellingPrice: product.sellingPrice,
          customPrice: product.sellingPrice,
          quantity: 1,
          availableStock: totals.available,
          addedAt: new Date(),
          addMethod: "MANUAL",
        },
      ]
    })

    setCartValidationErrors([])
  }

  const getVariantCartQuantity = (variantAssignmentId: number) =>
    cartItems.find((item) => item.variantAssignmentId === variantAssignmentId)
      ?.quantity ?? 0

  const handleViewProductDetails = (productId: number) => {
    setSelectedProductId(productId)
    setIsProductDialogOpen(true)
  }

  const handleCloseProductDialog = () => {
    setSelectedProductId(null)
    setIsProductDialogOpen(false)
  }

  const selectedProduct = React.useMemo(
    () => products.find((product) => product.id === selectedProductId) ?? null,
    [products, selectedProductId]
  )
  const selectedProductEffectiveAvailable = React.useMemo(() => {
    if (!selectedProduct) {
      return 0
    }

    if (selectedProduct.variants.length > 0) {
      return selectedProduct.variants.reduce(
        (sum, variant) => sum + getEffectiveVariantAvailability(variant),
        0
      )
    }

    return Math.max(selectedProduct.availableQuantity, 0)
  }, [getEffectiveVariantAvailability, selectedProduct])

  const variantMatrix = React.useMemo(
    () =>
      buildVariantMatrix<VariantMatrixEntry>(
        selectedProduct?.variants as VariantMatrixEntry[] | undefined
      ),
    [selectedProduct?.variants]
  )

  const orderedSizes = React.useMemo(() => {
    if (!variantMatrix.hasVariants) {
      return []
    }

    const selectedVariants = (selectedProduct?.variants ?? []) as Array<
      VariantMatrixEntry & {
        sizeName?: string | null
      }
    >

    if (!selectedVariants.length) {
      return variantMatrix.allSizes
    }

    const sizeOrderMap = new Map<string, number>()

    selectedVariants.forEach((variant) => {
      const sizeName = variant.sizeName ?? "Standard"
      const sortOrder =
        typeof variant.sizeSortOrder === "number"
          ? variant.sizeSortOrder
          : Number.MAX_SAFE_INTEGER
      const existing = sizeOrderMap.get(sizeName)
      if (existing === undefined || sortOrder < existing) {
        sizeOrderMap.set(sizeName, sortOrder)
      }
    })

    if (sizeOrderMap.size === 0) {
      return variantMatrix.allSizes
    }

    const collator = new Intl.Collator(locale, {
      sensitivity: "base",
      usage: "sort",
    })

    return [...variantMatrix.allSizes].sort((a, b) => {
      const orderA = sizeOrderMap.get(a) ?? Number.MAX_SAFE_INTEGER
      const orderB = sizeOrderMap.get(b) ?? Number.MAX_SAFE_INTEGER
      if (orderA === orderB) {
        return collator.compare(a, b)
      }
      return orderA - orderB
    })
  }, [
    variantMatrix.allSizes,
    variantMatrix.hasVariants,
    selectedProduct?.variants,
    locale,
  ])

  const getRealtimeVariantAvailability = React.useCallback(
    async (variantAssignmentId: number) => {
      const stocks = await getProductVariantStock(variantAssignmentId)

      const totals = stocks.reduce(
        (acc, stock) => {
          acc.quantity += Math.max(stock.quantity, 0)
          acc.reserved += Math.max(stock.reservedQuantity, 0)
          acc.available += Math.max(stock.availableQuantity, 0)
          return acc
        },
        { quantity: 0, reserved: 0, available: 0 }
      )

      return totals
    },
    []
  )

  const validateCartAgainstDatabase = React.useCallback(async () => {
    const nextErrors: string[] = []

    for (const item of cartItems) {
      const totals = await getRealtimeVariantAvailability(
        item.variantAssignmentId
      )
      const totalAvailable = totals.available
      const editCredit = getEditStockCreditForVariant(item.variantAssignmentId)
      const adjustedAvailable = totalAvailable + editCredit

      if (adjustedAvailable <= 0) {
        nextErrors.push(
          `${item.productName} (${item.variantDetails}) is no longer available.`
        )
        continue
      }

      if (item.quantity > adjustedAvailable) {
        nextErrors.push(
          `${item.productName} (${item.variantDetails}) has only ${formatNumber(adjustedAvailable)} available, but cart has ${formatNumber(item.quantity)}.`
        )
      }
    }

    setCartValidationErrors(nextErrors)

    return {
      valid: nextErrors.length === 0,
      errors: nextErrors,
    }
  }, [
    cartItems,
    editAvailableCreditByVariant,
    formatNumber,
    getEditStockCreditForVariant,
    getRealtimeVariantAvailability,
    isSplitEditMode,
  ])

  const runRoutePreviewForCurrentCart = React.useCallback(async () => {
    if (!routeContext?.cityId || !routeContext.city) {
      return {
        ok: false,
        error: "Please select delivery city before creating order.",
      }
    }

    if (!routeItems.length) {
      return {
        ok: false,
        error: "Please add at least one product before creating order.",
      }
    }

    setIsRouteLoading(true)
    try {
      const result = await previewOrderRoute({
        destinationCityId: routeContext.cityId,
        allowedWarehouseIds: splitOrderEdit?.originalWarehouseIds,
        sellerScoped: true,
        stockCredits: splitOrderEdit?.stockCredits,
        items: routeItems,
      })

      if (!result.success || !result.route) {
        setSplitPlan(null)
        setRouteContext((previous) =>
          previous
            ? {
                city: previous.city,
                cityId: previous.cityId,
              }
            : null
        )
        return {
          ok: false,
          error:
            result.error ??
            "No eligible fulfillment warehouse can serve this city with current items.",
        }
      }

      setRouteContext((previous) => ({
        city: previous?.city ?? result.route.destinationCityName,
        cityId: result.route.destinationCityId,
        deliveryFeeId: result.route.deliveryFeeId,
        deliveryFee: result.route.deliveryFeeAmount,
        routedWarehouseId: result.route.warehouseId,
        routedWarehouseName: result.route.warehouseName,
        routedDeliveryType: result.route.deliveryType,
        routedIsLocal: result.route.isLocal,
        pricingPolicyId: result.route.pricingPolicyId,
        pricingSource: result.route.pricingSource,
      }))

      setSplitPlan(null)

      return { ok: true, error: null }
    } catch (error) {
      console.error("Failed to preview route:", error)
      return {
        ok: false,
        error: toastsDictionary?.routingFailed?.description ??
          "Failed to resolve route. Please try again.",
      }
    } finally {
      setIsRouteLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    routeContext?.cityId,
    routeContext?.city,
    routeItems,
    splitOrderEdit?.originalWarehouseIds,
    splitOrderEdit?.stockCredits,
  ])

  const runSplitPreviewForCurrentCart = React.useCallback(async () => {
    if (!routeContext?.cityId || !routeItems.length) {
      setSplitPlan(null)
      return {
        ok: false,
        error: "Please select city and add items before split suggestion.",
      }
    }

    setIsSplitPreviewLoading(true)
    try {
      const splitPreview = await previewSplitOrderPlan({
        destinationCityId: routeContext.cityId,
        allowedWarehouseIds: splitOrderEdit?.originalWarehouseIds,
        sellerScoped: true,
        maxSplitOrders: 3,
        stockCredits: splitOrderEdit?.stockCredits,
        items: cartItems.map((item) => ({
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
          sellingPrice: item.customPrice,
        })),
      })

      if (!splitPreview.success || !splitPreview.plan) {
        setSplitPlan(null)
        return {
          ok: false,
          error:
            splitPreview.error ??
            toastsDictionary?.splitPreviewFailed?.description ??
            "No split order suggestion is available for this cart.",
        }
      }

      setSplitPlan({
        destinationCityId: splitPreview.plan.destinationCityId,
        destinationCityName: splitPreview.plan.destinationCityName,
        splitCount: splitPreview.plan.splitCount,
        totalDeliveryFee: splitPreview.plan.totalDeliveryFee,
        totalItemsSubtotal: splitPreview.plan.totalItemsSubtotal,
        grandTotal: splitPreview.plan.grandTotal,
        orders: splitPreview.plan.orders.map((order) => ({
          warehouseId: order.warehouseId,
          warehouseName: order.warehouseName,
          deliveryFeeAmount: order.deliveryFeeAmount,
          itemCount: order.itemCount,
          itemsSubtotal: order.itemsSubtotal,
          orderTotal: order.orderTotal,
          items: order.items.map((line) => ({
            variantAssignmentId: line.variantAssignmentId,
            quantity: line.quantity,
            sellingPrice: line.sellingPrice,
            lineTotal: line.lineTotal,
          })),
        })),
      })

      return { ok: true, error: null }
    } catch (error) {
      console.error("Failed to preview split plan:", error)
      setSplitPlan(null)
      return {
        ok: false,
        error: toastsDictionary?.splitPreviewError?.description ??
          "Failed to generate split order suggestion.",
      }
    } finally {
      setIsSplitPreviewLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    cartItems,
    routeContext?.cityId,
    routeItems,
    splitOrderEdit?.originalWarehouseIds,
    splitOrderEdit?.stockCredits,
  ])

  React.useEffect(() => {
    setRouteContext((previous) => {
      if (!previous) {
        return previous
      }

      return {
        city: previous.city,
        cityId: previous.cityId,
      }
    })
    setSplitPlan(null)
    setIsSplitDialogOpen(false)
  }, [cartItems])

  const handleRemoveFromCart = (variantAssignmentId: number) => {
    setCartItems((previous) =>
      previous.filter(
        (item) => item.variantAssignmentId !== variantAssignmentId
      )
    )
    setCartValidationErrors([])
  }

  const handleUpdateCartItem = (
    variantAssignmentId: number,
    updates: Partial<OrderCartItem>
  ) => {
    setCartItems((previous) =>
      previous.map((item) => {
        if (item.variantAssignmentId !== variantAssignmentId) {
          return item
        }

        const nextQuantity =
          typeof updates.quantity === "number"
            ? Math.min(Math.max(updates.quantity, 1), item.availableStock)
            : item.quantity

        return {
          ...item,
          ...updates,
          quantity: nextQuantity,
        }
      })
    )
    setCartValidationErrors([])
  }

  const currentOrderStatus = useForceConfirmed
    ? ("FORCE_CONFIRMED" as const)
    : isConfirmed
      ? ("CONFIRMED" as const)
      : ("NOT_CONFIRMED" as const)

  const handleCreateOrder = async () => {
    setIsCreatingOrder(true)

    if (
      !baseCustomerInfo ||
      !routeContext?.cityId ||
      !routeContext?.routedWarehouseId
    ) {
      setIsCreatingOrder(false)
      toast({
        title: dictionary?.toasts?.missingInfo?.title ?? "Missing Information",
        description:
          dictionary?.toasts?.missingInfo?.description ??
          toastsDictionary?.missingInfo?.description ?? "Please complete all required fields before creating the order.",
        variant: "destructive",
      })
      return
    }

    if (cartItems.length === 0) {
      setIsCreatingOrder(false)
      toast({
        title: dictionary?.toasts?.missingInfo?.title ?? "Missing Information",
        description:
          dictionary?.toasts?.missingInfo?.description ??
          toastsDictionary?.missingInfo?.description ?? "Please complete all required fields before creating the order.",
        variant: "destructive",
      })
      return
    }

    const stockValidation = await validateCartAgainstDatabase()
    if (!stockValidation.valid) {
      setIsCreatingOrder(false)
      toast({
        title: "Stock updated",
        description:
          toastsDictionary?.stockUpdated?.description ??
          "Some cart items changed stock availability. Please review cart errors.",
        variant: "destructive",
      })
      return
    }

    const routePreview = await runRoutePreviewForCurrentCart()
    if (!routePreview.ok) {
      setIsCreatingOrder(false)
      toast({
        title: toastsDictionary?.routingFailed?.title ?? "Routing failed",
        description:
          routePreview.error ??
          toastsDictionary?.routingFailed?.description ??
          "Could not resolve route for current city and cart items.",
        variant: "destructive",
      })
      return
    }
    try {
      const baseOrderData = {
        destinationCityId: routeContext.cityId,
        customerId: baseCustomerInfo.id || undefined,
        customerInfo: {
          phone: baseCustomerInfo.phone,
          name: baseCustomerInfo.name,
          address: baseCustomerInfo.address,
          city: routeContext.city,
          notes: baseCustomerInfo.notes,
        },
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
          sellingPrice: item.customPrice,
        })),
        paymentMethod:
          splitOrderEdit?.paymentMethod ?? ("CASH_ON_DELIVERY" as const),
        status: currentOrderStatus,
        notes: orderNotes || undefined,
      }

      const result = isSplitEditMode
        ? await editOrderGroup({
            splitGroupId: splitOrderEdit!.splitGroupId,
            ...baseOrderData,
            destinationCityId: routeContext.cityId,
            paymentStatus: splitOrderEdit!.paymentStatus,
            maxSplitOrders: 3,
          })
        : await createOrder({
            ...baseOrderData,
            warehouseId: routeContext.routedWarehouseId,
            deliveryFeeId: routeContext.deliveryFeeId,
            deliveryFeeAmount: routeContext.deliveryFee,
            pricingPolicyId: routeContext.pricingPolicyId,
            pricingSource: routeContext.pricingSource,
          })

      if (result.success) {
        const createdOrderLabel = Array.isArray(result.orderNumbers)
          ? result.orderNumbers.join(", ")
          : result.orderNumber ?? "#"
        const totalItemsCreated = result.totalItems ?? totalItems

        toast({
          title: isSplitEditMode
            ? splitGroupDictionary?.toasts?.successTitle ??
              "Split order group updated"
            : dictionary?.toasts?.success?.title ?? "Order Created Successfully",
          description:
            isSplitEditMode
              ? formatTemplate(splitGroupDictionary?.toasts?.successDescription, {
                  orderNumbers: createdOrderLabel,
                  itemCount: totalItemsCreated.toString(),
                }) ??
                `Replacement order set created: ${createdOrderLabel}`
              : formatTemplate(dictionary?.toasts?.success?.description, {
                    orderNumber: createdOrderLabel,
                    itemCount: totalItemsCreated.toString(),
                  }) ??
                `Order ${createdOrderLabel} has been created with ${totalItemsCreated} items.`,
        })

        router.push(localizedOrdersPath)
      } else {
        throw new Error(
          result.error ||
            (isSplitEditMode
              ? splitGroupDictionary?.toasts?.errorTitle ??
                "Failed to update split order group"
              : toastsDictionary?.error?.title ?? "Failed to create order")
        )
      }
    } catch (error) {
      console.error(
        isSplitEditMode
          ? "Failed to update split order group:"
          : "Failed to create order:",        error
      )
      toast({
        title: isSplitEditMode
          ? splitGroupDictionary?.toasts?.errorTitle ??
            "Split order update failed"
          : dictionary?.toasts?.error?.title ?? "Order Creation Failed",
        description:
          error instanceof Error && error.message
            ? error.message
            : isSplitEditMode
              ? splitGroupDictionary?.toasts?.errorDescription ??
                "An unexpected error occurred"
              : (dictionary?.toasts?.error?.defaultDescription ??
                "An unexpected error occurred"),
        variant: "destructive",
      })
    } finally {
      setIsCreatingOrder(false)
    }
  }

  const handleCreateSplitOrders = async () => {
    if (!baseCustomerInfo || !routeContext?.cityId || !splitPlan) {
      toast({
        title: toastsDictionary?.missingInfoSplit?.title ?? "Missing information",
        description:
          toastsDictionary?.missingInfoSplit?.description ??
          "Please complete customer details, city, and split suggestion before continuing.",
        variant: "destructive",
      })
      return
    }

    setIsCreatingSplitOrders(true)
    try {
      const baseOrderData = {
        destinationCityId: routeContext.cityId,
        customerId: baseCustomerInfo.id || undefined,
        customerInfo: {
          phone: baseCustomerInfo.phone,
          name: baseCustomerInfo.name,
          address: baseCustomerInfo.address,
          city: routeContext.city,
          notes: baseCustomerInfo.notes,
        },
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantAssignmentId: item.variantAssignmentId,
          quantity: item.quantity,
          sellingPrice: item.customPrice,
        })),
        paymentMethod:
          splitOrderEdit?.paymentMethod ?? ("CASH_ON_DELIVERY" as const),
        status: currentOrderStatus,
        notes: orderNotes || undefined,
        maxSplitOrders: 3,
      }

      const result = isSplitEditMode
        ? await editOrderGroup({
            splitGroupId: splitOrderEdit!.splitGroupId,
            ...baseOrderData,
            paymentStatus: splitOrderEdit!.paymentStatus,
          })
        : await createSplitOrders(baseOrderData)

      if (result.success) {
        const orderNumbers = Array.isArray(result.orderNumbers)
          ? result.orderNumbers.join(", ")
          : ""

        toast({
          title: isSplitEditMode
            ? splitGroupDictionary?.toasts?.splitSuccessTitle ??
              "Split order group updated"
            : "Split orders created",
          description:
            orderNumbers.length > 0
              ? isSplitEditMode
                ? `Replaced the split group with ${result.splitCount ?? splitPlan.splitCount} orders: ${orderNumbers}`
                : `Created ${result.splitCount ?? splitPlan.splitCount} orders: ${orderNumbers}`
              : isSplitEditMode
                ? `Updated the split group with ${result.splitCount ?? splitPlan.splitCount} orders.`
                : `Created ${result.splitCount ?? splitPlan.splitCount} split orders successfully.`,
        })

        setIsSplitDialogOpen(false)
        router.push(localizedOrdersPath)
        return
      }

      throw new Error(
        result.error ||
          (isSplitEditMode
            ? "Failed to update split order group"
            : "Failed to create split orders")
      )
    } catch (error) {
      console.error(
        isSplitEditMode
          ? "Failed to update split order group:"
          : "Failed to create split orders:",
        error
      )
      toast({
        title: isSplitEditMode
          ? splitGroupDictionary?.toasts?.errorTitle ??
            "Split order update failed"
          : toastsDictionary?.error?.title ?? "Split order creation failed",
        description:
          error instanceof Error && error.message
            ? error.message
            : isSplitEditMode
              ? splitGroupDictionary?.toasts?.errorDescription ??
                "An unexpected error occurred"
              : toastsDictionary?.error?.defaultDescription ??
                "An unexpected error occurred",
        variant: "destructive",
      })
    } finally {
      setIsCreatingSplitOrders(false)
    }
  }

  const handleOpenCreateDialog = async () => {
    if (!canCreateOrder) {
      toast({
        title: dictionary?.toasts?.missingInfo?.title ?? "Missing Information",
        description:
          dictionary?.toasts?.missingInfo?.description ??
          toastsDictionary?.missingInfo?.description ?? "Please complete all required fields before creating the order.",
        variant: "destructive",
      })
      return
    }

    setIsRoutingForCreate(true)
    const stockValidation = await validateCartAgainstDatabase()
    if (!stockValidation.valid) {
      setIsRoutingForCreate(false)
      toast({
        title: "Stock updated",
        description:
          toastsDictionary?.stockUpdated?.description ??
          "Some cart items changed stock availability. Please review cart errors.",
        variant: "destructive",
      })
      return
    }

    const routePreview = await runRoutePreviewForCurrentCart()
    setIsRoutingForCreate(false)

    if (!routePreview.ok) {
      if (!splitOrderSuggestionEnabled) {
        toast({
          title: toastsDictionary?.routingFailed?.title ?? "Routing failed",
          description:
            routePreview.error ??
            toastsDictionary?.routingFailed?.description ??
          "Could not resolve route for current city and cart items.",
          variant: "destructive",
        })
        return
      }

      const splitPreview = await runSplitPreviewForCurrentCart()

      if (splitPreview.ok) {
        setIsSplitDialogOpen(true)
        toast({
          title: isSplitEditMode
            ? splitGroupDictionary?.dialogs?.splitTitle ??
              toastsDictionary?.replacementSplitAvailable?.title ??
              "Replacement split plan available"
            : toastsDictionary?.splitAvailable?.title ??
              "Split suggestion available",
          description:
            isSplitEditMode
              ? splitGroupDictionary?.dialogs?.splitDescription ??
                toastsDictionary?.replacementSplitAvailable?.description ??
                "No single warehouse can fulfill this cart. Review the replacement split plan."
              : toastsDictionary?.splitAvailable?.description ??
                "No single warehouse can fulfill this cart. Review suggested split orders.",
        })
        return
      }

      toast({
        title: toastsDictionary?.routingFailed?.title ?? "Routing failed",
        description:
          splitPreview.error ??
          routePreview.error ??
          toastsDictionary?.routingFailed?.description ??
          "Could not resolve route for current city and cart items.",
        variant: "destructive",
      })
      return
    }

    setIsCreateDialogOpen(true)
  }

  const creatingButtonLabel = isSplitEditMode
    ? splitGroupDictionary?.buttons?.saving ?? "Saving split order changes..."
    : buttonsDictionary?.creating ?? "Creating Order…"
  const createButtonLabel = isSplitEditMode
    ? splitGroupDictionary?.buttons?.save?.replace(
        "{total}",
        formatAmount(orderGrandTotal)
      ) ?? `Save Split Group Changes (${formatAmount(orderGrandTotal)})`
    : buttonsDictionary?.create?.replace(
          "{total}",
          formatAmount(orderGrandTotal)
         ) ?? `Create Order (${formatAmount(orderGrandTotal)})`
  const itemLineCountLabel = `${cartItems.length} line${cartItems.length === 1 ? "" : "s"}`

  return (
    <div className="space-y-3">
      {isSplitEditMode ? (
        <Alert>
          <AlertDescription className="space-y-3">
            {splitOrderEdit!.orderCount > 1 ? (
              <>
                <div className="space-y-1">
                  <p className="font-medium">
                    {formatTemplate(splitGroupDictionary?.notice?.title, {
                      count: String(splitOrderEdit!.orderCount),
                    }) ??
                      `Editing all ${splitOrderEdit!.orderCount} orders in this split group.`}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {splitGroupDictionary?.notice?.description ??
                      "Saving replaces the current split children with a freshly routed order result."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {splitOrderEdit!.siblingOrders.map((order) => (
                    <Badge key={order.id} variant="outline">
                      {order.orderNumber} - {order.warehouseName}
                    </Badge>
                  ))}
                </div>

                {Object.values(splitOrderEdit!.warnings).some(Boolean) ? (
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="font-medium text-foreground">
                      {splitGroupDictionary?.conflicts?.title ??
                        "Existing child orders differ. The opened order is used as the starting point for conflicting fields."}
                    </p>
                    {splitOrderEdit!.warnings.mixedStatuses ? (
                      <p>
                        {splitGroupDictionary?.conflicts?.statuses ??
                          "Child orders had different statuses."}
                      </p>
                    ) : null}
                    {splitOrderEdit!.warnings.mixedAddresses ? (
                      <p>
                        {splitGroupDictionary?.conflicts?.addresses ??
                          "Child orders had different addresses."}
                      </p>
                    ) : null}
                    {splitOrderEdit!.warnings.mixedCities ? (
                      <p>
                        {splitGroupDictionary?.conflicts?.cities ??
                          "Child orders had different cities."}
                      </p>
                    ) : null}
                    {splitOrderEdit!.warnings.mixedNotes ? (
                      <p>
                        {splitGroupDictionary?.conflicts?.notes ??
                          "Child orders had different notes."}
                      </p>
                    ) : null}
                    {splitOrderEdit!.warnings.mixedPrices ? (
                      <p>
                        {splitGroupDictionary?.conflicts?.prices ??
                          "Some shared variants had different customer prices."}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="space-y-1">
                <p className="font-medium">
                  {formatTemplate(splitGroupDictionary?.notice?.singleTitle, {
                    orderNumber: splitOrderEdit!.sourceOrderNumber,
                  }) ?? `Editing Order ${splitOrderEdit!.sourceOrderNumber}`}
                </p>
                <p className="text-sm text-muted-foreground">
                  {splitGroupDictionary?.notice?.singleDescription ??
                    "Saving will re-route and replace the order with updated details."}
                </p>
              </div>
            )}
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="overflow-hidden rounded-xl border bg-card">
        <button
          type="button"
          onClick={() => setIsCustomerOpen((previous) => !previous)}
          className="flex w-full items-center justify-between p-4 text-left touch-manipulation"
        >
          <div className="flex items-center gap-2.5">
            <div
              className={cn(
                "shrink-0 rounded-full p-1.5 transition-colors",
                isBaseCustomerInfoComplete
                  ? "bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400"
                  : "bg-primary/10 text-primary"
              )}
            >
              {isBaseCustomerInfoComplete ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <User className="h-4 w-4" />
              )}
            </div>
            <span className="text-sm font-semibold">
              {stepsDictionary?.customer?.title?.replace(/^\d+\.\s*/, "") ??
                "Customer Information"}
            </span>
            {isBaseCustomerInfoComplete && (
              <Badge
                variant="secondary"
                className="gap-1 border-0 bg-green-100 text-xs text-green-700 dark:bg-green-500/20 dark:text-green-400"
              >
                <CheckCircle2 className="h-3 w-3" />
                {baseCustomerInfo?.name}
              </Badge>
            )}
          </div>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
              isCustomerOpen && "rotate-180"
            )}
          />
        </button>

        <div
          className={cn(
            "transition-all duration-200 ease-in-out",
            isCustomerOpen
              ? "max-h-[2000px] opacity-100"
              : "max-h-0 overflow-hidden opacity-0"
          )}
        >
          <div className="border-t px-4 pb-4 pt-3">
            <CustomerInfoForm
              routeItems={[]}
              onCustomerInfoComplete={handleBaseCustomerInfoComplete}
              dictionary={customerFormDictionary}
              locale={locale}
              hideCitySelector={true}
              showDeliveryPreview={false}
              initialData={customerFormInitialDataRef.current}
            />
          </div>
        </div>
      </section>

      <section ref={productsRef} className="scroll-mt-4">
        {canShowProducts ? (
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center gap-2.5 p-4">
              <div className="shrink-0 rounded-full bg-primary/10 p-1.5 text-primary">
                <Package className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold">
                {stepsDictionary?.products?.title?.replace(/^\d+\.\s*/, "") ??
                  "Products"}
              </span>
              {totalItems > 0 && (
                <Badge className="border-0 bg-primary/10 text-xs text-primary hover:bg-primary/20">
                  {formatItemsBadge(totalItems)}
                </Badge>
              )}
            </div>

            <div className="space-y-4 border-t px-4 pb-4 pt-3">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <SearchInputIcon />
                  <Input
                    value={productSearch}
                    onChange={(event) => setProductSearch(event.target.value)}
                    placeholder={
                      productSelectionDictionary?.search?.placeholder ??
                      "Search products by name or code..."
                    }
                    className="pl-9"
                  />
                </div>

                <select
                  value={selectedCategory || "all"}
                  onChange={(event) =>
                    setSelectedCategory(
                      event.target.value === "all" ? "" : event.target.value
                    )
                  }
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="all">
                    {productSelectionDictionary?.filters?.categoryPlaceholder ??
                      "All Categories"}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              {isProductsLoading ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-48 rounded-lg bg-muted animate-pulse"
                    />
                  ))}
                </div>
              ) : products.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {productSelectionDictionary?.emptyState?.title ??
                    "No products found"}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                    {products.map((product) => {
                      return (
                        <div
                          key={product.id}
                          className="group overflow-hidden rounded-lg border-2 bg-card transition-shadow duration-200 hover:shadow-md border-green-200"
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden bg-gray-100">
                            {product.image ? (
                              <Image
                                src={product.image}
                                alt={product.name}
                                fill
                                className="object-cover transition-transform duration-300 group-hover:scale-105"
                                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center">
                                <Package className="h-8 w-8 text-muted-foreground" />
                              </div>
                            )}
                            <div className="absolute right-1.5 top-1.5">
                              <Badge className="bg-green-500 hover:bg-green-600">
                                {productSelectionDictionary?.statuses?.inStock
                                  ?.badge ?? "✅ In Stock"}
                              </Badge>
                            </div>
                          </div>

                          <div className="space-y-1.5 p-2.5">
                            <div>
                              <h3
                                className="truncate text-sm font-semibold leading-tight"
                                title={product.name}
                              >
                                {product.name}
                              </h3>
                              <p className="text-xs text-muted-foreground">
                                {product.code}
                              </p>
                            </div>

                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">
                                {productSelectionDictionary?.metrics?.price ??
                                  "Price"}
                              </span>
                              <span className="font-semibold">
                                {formatAmount(product.sellingPrice)}
                              </span>
                            </div>

                            <Button
                              type="button"
                              variant="outline"
                              className="w-full"
                              size="sm"
                              onClick={() =>
                                handleViewProductDetails(product.id)
                              }
                            >
                              <Eye className="mr-1.5 h-3.5 w-3.5" />
                              <span className="text-xs">
                                {productSelectionDictionary?.buttons
                                  ?.viewDetails ?? "View Details"}
                              </span>
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {hasMoreProducts && (
                    <div className="flex justify-center">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          setProductPage((previous) => previous + 1)
                        }
                        disabled={isLoadingMoreProducts}
                      >
                        {isLoadingMoreProducts ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {productSelectionDictionary?.buttons?.loading ?? "Loading..."}
                          </>
                        ) : (
                          productSelectionDictionary?.buttons?.loadMore ?? "Load More"
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed bg-muted/30 p-8 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              Complete customer information first.
            </p>
          </div>
        )}
      </section>

      <Dialog
        open={isProductDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            handleCloseProductDialog()
          }
        }}
      >
        <DialogContent className="w-full max-w-[95vw] sm:max-w-5xl lg:max-w-6xl xl:max-w-7xl max-h-[90vh] overflow-hidden p-0">
          <DialogHeader className="px-3 pt-4 sm:px-6 sm:pt-6">
            <DialogTitle className="flex flex-wrap items-center justify-center gap-2 text-center sm:justify-start sm:text-left">
              <ShoppingCart className="h-5 w-5" />
              {selectedProduct
                ? `${selectedProduct.name} - ${productDialogDictionary?.table?.title ?? "Select Variant to Order"}`
                : productDialogDictionary?.titles?.loading ?? "Loading..."}
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-muted-foreground sm:text-left">
              {selectedProduct
                ? (productDialogDictionary?.descriptions?.default ?? "Choose a variant of {code} to add to your order").replace("{code}", selectedProduct.code)
                : productDialogDictionary?.descriptions?.loading ?? "Loading product information..."}
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-[70vh] overflow-y-auto px-2 pb-6 sm:px-6">
            {!selectedProduct ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <div className="space-y-6">
                {selectedProduct.image ? (
                  <div className="relative h-24 w-24 overflow-hidden rounded-lg bg-gray-100">
                    <Image
                      src={selectedProduct.image}
                      alt={selectedProduct.name}
                      fill
                      className="object-cover"
                      sizes="96px"
                    />
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="rounded-lg border p-4">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">
                      Total Items
                    </p>
                    <p className="text-lg font-bold sm:text-2xl">
                      {formatNumber(
                        selectedProduct.totalQuantity ??
                          selectedProduct.availableQuantity
                      )}
                    </p>
                  </div>
                  <div className="rounded-lg border p-4">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">
                      Available
                    </p>
                    <p className="text-lg font-bold text-green-600 sm:text-2xl">
                      {formatNumber(selectedProductEffectiveAvailable)}
                    </p>
                  </div>
                </div>

                {selectedProduct.reservedQuantity ? (
                  <Alert>
                    <AlertDescription>
                      {formatNumber(selectedProduct.reservedQuantity)} items
                      reserved.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {isRouteLoading ? (
                  <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking stock...
                  </div>
                ) : null}

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold">
                    Select Variant to Add to Order
                  </h4>

                  {!variantMatrix.hasVariants ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                      No variants found for this product.
                    </div>
                  ) : (
                    <div className="-mx-2 overflow-x-auto px-2 sm:mx-0 sm:px-0">
                      <div className="min-w-max">
                        <Table className="min-w-full border-collapse">
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-28 whitespace-nowrap bg-background text-center text-xs font-semibold sm:sticky sm:left-0 sm:z-20 sm:w-36 sm:text-sm">
                                Color / Size
                              </TableHead>
                              {orderedSizes.map((size) => (
                                <TableHead
                                  key={size}
                                  className="min-w-[90px] whitespace-nowrap text-center text-xs font-semibold sm:min-w-[130px] sm:text-sm"
                                >
                                  {size}
                                </TableHead>
                              ))}
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {Array.from(variantMatrix.variantsByColor.entries())
                              .sort(([colorA], [colorB]) =>
                                colorA.localeCompare(colorB, locale, {
                                  sensitivity: "base",
                                  numeric: true,
                                })
                              )
                              .map(([colorName, colorEntry]) => {
                                const colorHex = resolveVariantColorHex(
                                  colorEntry.sample
                                )

                                return (
                                  <TableRow key={colorName}>
                                    <TableCell className="bg-background align-top font-medium sm:sticky sm:left-0 sm:z-10">
                                      <div className="flex flex-col items-center gap-2 sm:gap-3">
                                        <span
                                          className="h-8 w-8 flex-shrink-0 rounded-full border border-border sm:h-10 sm:w-10"
                                          style={{ backgroundColor: colorHex }}
                                        />
                                        <span className="text-center text-[11px] font-medium sm:text-sm">
                                          {colorName}
                                        </span>
                                      </div>
                                    </TableCell>

                                    {orderedSizes.map((size) => {
                                      const variant =
                                        colorEntry.bySize.get(size)

                                      if (!variant) {
                                        return (
                                          <TableCell
                                            key={size}
                                            className="p-2 text-center align-top sm:p-3"
                                          >
                                            <span className="text-xs text-muted-foreground sm:text-sm">
                                              -
                                            </span>
                                          </TableCell>
                                        )
                                      }

                                      const cartQuantity =
                                        getVariantCartQuantity(
                                          variant.variantAssignmentId
                                        )
                                      const availableQuantity =
                                        getEffectiveVariantAvailability(
                                          variant
                                        )
                                      const reservedQuantity = Math.max(
                                        variant.reservedQuantity ?? 0,
                                        0
                                      )
                                      const canAddMore =
                                        cartQuantity < availableQuantity
                                      const isAdding =
                                        addingVariantIds.includes(
                                          variant.variantAssignmentId
                                        )
                                      const onAddVariant = () => {
                                        void (async () => {
                                          const variantId =
                                            variant.variantAssignmentId
                                          setAddingVariantIds((previous) =>
                                            previous.includes(variantId)
                                              ? previous
                                              : [...previous, variantId]
                                          )
                                          try {
                                            const totals =
                                              await getRealtimeVariantAvailability(
                                                variantId
                                              )
                                            const rawAvailable = Math.max(
                                              totals.available,
                                              0
                                            )

                                            const refreshedAvailable = Math.max(
                                              rawAvailable +
                                                getEditStockCreditForVariant(
                                                  variantId
                                                ),
                                              0
                                            )
                                            if (
                                              refreshedAvailable !==
                                              availableQuantity
                                            ) {
                                              setProducts((previousProducts) =>
                                                previousProducts.map((entry) =>
                                                  entry.id !==
                                                  selectedProduct.id
                                                    ? entry
                                                    : {
                                                        ...entry,
                                                        totalQuantity:
                                                          entry.totalQuantity !==
                                                          undefined
                                                            ? Math.max(
                                                                entry.totalQuantity -
                                                                  (variant.quantity ??
                                                                    0) +
                                                                  totals.quantity,
                                                                0
                                                              )
                                                            : entry.totalQuantity,
                                                        reservedQuantity:
                                                          entry.reservedQuantity !==
                                                          undefined
                                                            ? Math.max(
                                                                entry.reservedQuantity -
                                                                  (variant.reservedQuantity ??
                                                                    0) +
                                                                  totals.reserved,
                                                                0
                                                              )
                                                            : entry.reservedQuantity,
                                                        availableQuantity:
                                                          Math.max(
                                                            entry.availableQuantity -
                                                              variant.availableQuantity +
                                                              rawAvailable,
                                                            0
                                                          ),
                                                        variants:
                                                          entry.variants.map(
                                                            (entryVariant) =>
                                                              entryVariant.variantAssignmentId ===
                                                              variant.variantAssignmentId
                                                                ? {
                                                                    ...entryVariant,
                                                                    quantity:
                                                                      totals.quantity,
                                                                    reservedQuantity:
                                                                      totals.reserved,
                                                                    availableQuantity:
                                                                      rawAvailable,
                                                                  }
                                                                : entryVariant
                                                          ),
                                                      }
                                                )
                                              )
                                            }

                                            handleAddVariantToCart(
                                              selectedProduct,
                                              {
                                                ...variant,
                                                quantity: totals.quantity,
                                                reservedQuantity:
                                                  totals.reserved,
                                                availableQuantity: rawAvailable,
                                              }
                                            )
                                          } catch (error) {
                                            console.error(
                                              "Failed to add variant to cart:",
                                              error
                                            )
                                            toast({
                                              title:
                                                productDialogDictionary?.messages?.addFailed ??
                                                "Failed to add variant",
                                              description:
                                                toastsDictionary?.retryFailed?.description ??
                                                "Please try again.",
                                              variant: "destructive",
                                            })
                                          } finally {
                                            setAddingVariantIds((previous) =>
                                              previous.filter(
                                                (id) => id !== variantId
                                              )
                                            )
                                          }
                                        })()
                                      }

                                      return (
                                        <TableCell
                                          key={size}
                                          className="p-2 text-center align-top sm:p-3"
                                        >
                                          <div className="flex flex-col gap-2">
                                            <div className="flex flex-wrap items-center justify-center gap-2">
                                              <Badge className="bg-black text-white px-2 py-0.5 text-[11px] font-semibold tracking-wide sm:text-xs">
                                                {formatNumber(
                                                  availableQuantity
                                                )}
                                              </Badge>
                                              <Badge
                                                variant="secondary"
                                                className="px-2 py-0.5 text-[11px] font-semibold tracking-wide sm:text-xs"
                                              >
                                                {formatNumber(reservedQuantity)}
                                              </Badge>
                                            </div>

                                            {cartQuantity > 0 && (
                                              <Badge className="px-2 py-0.5 text-[11px] sm:text-xs bg-blue-500">
                                                Cart:{" "}
                                                {formatNumber(cartQuantity)}
                                              </Badge>
                                            )}

                                            <Button
                                              size="sm"
                                              disabled={!canAddMore || isAdding}
                                              className="w-full text-xs"
                                              onClick={onAddVariant}
                                            >
                                              {isAdding ? (
                                                <>
                                                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                                  {productDialogDictionary?.buttons?.add ?? "Adding..."}...
                                                </>
                                              ) : canAddMore ? (
                                                `+ ${productDialogDictionary?.buttons?.add ?? "Add"}`
                                              ) : (
                                                productDialogDictionary?.buttons?.max ?? "Max"
                                              )}
                                            </Button>
                                          </div>
                                        </TableCell>
                                      )
                                    })}
                                  </TableRow>
                                )
                              })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {cartItems.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center gap-2.5 p-4">
            <div className="shrink-0 rounded-full bg-orange-100 p-1.5 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
              <ShoppingCart className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold">
              {stepsDictionary?.cart?.title?.replace(/^\d+\.\s*/, "") ?? "Cart"}
            </span>
            <Badge className="border-0 bg-orange-100 text-xs text-orange-700 hover:bg-orange-200 dark:bg-orange-500/20 dark:text-orange-400">
              {formatItemsBadge(totalItems)}
            </Badge>
          </div>
          <div className="border-t px-4 pb-4 pt-3">
            <OrderCartTable
              items={cartItems}
              deliveryFee={0}
              onRemoveItem={handleRemoveFromCart}
              onUpdateItem={handleUpdateCartItem}
              dictionary={cartTableDictionary}
            />
            {cartValidationErrors.length > 0 ? (
              <Alert variant="destructive" className="mt-3">
                <AlertDescription>
                  <ul className="space-y-1 text-xs">
                    {cartValidationErrors.map((error) => (
                      <li key={error}>{error}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}
          </div>
        </section>
      )}

      {cartItems.length > 0 && (
        <section className="overflow-hidden rounded-xl border bg-card p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="h-4 w-4" />
            3. City and routing finalization
          </div>

          <CitySelector
            warehouseId={undefined}
            value={routeContext?.city ?? ""}
            onSelect={(selection) => {
              handleCitySelect(
                selection.cityId,
                selection.city,
                selection.baseFee
              )
            }}
            placeholder={
              customerFormDictionary?.placeholders?.city ??
              "Select delivery city"
            }
            searchPlaceholder={
              customerFormDictionary?.citySelector?.searchPlaceholder ??
              "Search cities..."
            }
            noResultsText={
              customerFormDictionary?.citySelector?.empty ?? "No city found."
            }
            loadingText={
              customerFormDictionary?.citySelector?.loading ?? "Loading cities..."
            }
            scrollForMoreText={
              customerFormDictionary?.citySelector?.scrollForMore ??
              "Scroll for more ({count} of {total})"
            }
          />

          {isRouteLoading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              {customerFormDictionary?.citySelector?.loading ?? "Loading..."}
            </div>
          )}

          {routeContext?.routedWarehouseId && routeContext.routedWarehouseName ? (
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2.5 text-sm">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">
                {customerFormDictionary?.delivery?.via ?? "via"}
              </span>
              <span className="font-medium">{routeContext.routedWarehouseName}</span>
              {routeContext.deliveryFee != null && (
                <>
                  <span className="text-muted-foreground mx-1">|</span>
                  <span className="font-medium">{formatAmount(routeContext.deliveryFee)}</span>
                </>
              )}
            </div>
          ) : routeContext?.cityId && routeContext.estimatedDeliveryFee != null ? (
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-2.5 text-sm">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">
                {totalsDictionary?.deliveryFee ?? "Delivery Fee"}
              </span>
              <span className="font-medium">
                {formatAmount(routeContext.estimatedDeliveryFee)}
              </span>
            </div>
          ) : null}
        </section>
      )}

      {cartItems.length > 0 && selectedCityId && (
        <section
          ref={postCitySectionRef}
          className="overflow-hidden rounded-xl border bg-card p-4 space-y-4"
        >
          <OrderNotesForm
            value={orderNotes}
            onChange={setOrderNotes}
            dictionary={notesFormDictionary}
          />

          <Separator />

          <div className="grid grid-cols-2 gap-2.5 text-sm sm:grid-cols-4">
            <div className="rounded-lg bg-muted/50 p-2.5">
              <span className="text-xs text-muted-foreground">
                {profitDictionary?.costPrice ?? "Cost Price"}
              </span>
              <p className="font-semibold tabular-nums">
                {formatAmount(totalCostPrice)}
              </p>
            </div>
            <div className="rounded-lg bg-muted/50 p-2.5">
              <span className="text-xs text-muted-foreground">
                {totalsDictionary?.deliveryFee ?? "Delivery Fee"}
              </span>
              <p className="font-semibold tabular-nums">
                {hasRoute
                  ? formatAmount(deliveryFee)
                  : routeContext?.estimatedDeliveryFee != null
                    ? formatAmount(routeContext.estimatedDeliveryFee)
                    : totalsDictionary?.resolvedAtCreateStep ??
                      "Resolved at create step"}
              </p>
            </div>
            <div
              className={cn(
                "rounded-lg p-2.5",
                sellerProfit >= 0
                  ? "bg-green-50 dark:bg-green-500/10"
                  : "bg-red-50 dark:bg-red-500/10"
              )}
            >
              <span className="text-xs text-muted-foreground">
                {profitDictionary?.title ?? (isAdmin ? "Seller Profit" : "Your Profit")}
              </span>
              <p
                className={cn(
                  "font-semibold tabular-nums",
                  sellerProfit >= 0 ? "text-green-600" : "text-red-600"
                )}
              >
                {formatAmount(sellerProfit, { signDisplay: "always" })}
              </p>
            </div>
            <div className="rounded-lg bg-primary/5 p-2.5">
              <span className="text-xs text-muted-foreground">Total</span>
              <p className="font-bold tabular-nums text-primary">
                {formatAmount(orderGrandTotal)}
              </p>
            </div>
          </div>

          {hasForceConfirmRisk && (
            <Alert className="border-amber-300 bg-amber-50 text-amber-900">
              <AlertDescription className="space-y-2">
                <p className="font-medium">
                  {forceConfirmDictionary?.alertTitle ??
                    "Force Confirmed order detected"}
                </p>
                {forceReasons.length > 0 ? (
                  <p className="text-xs">{forceReasons.join(" • ")}</p>
                ) : null}
                <p className="text-xs">
                  {forceConfirmDictionary?.liabilityNote ??
                    "If this client refuses delivery (رفض), the return fee will be charged to you."}
                </p>
              </AlertDescription>
            </Alert>
          )}

          {!hasForceConfirmRisk && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="confirm-order"
                checked={isConfirmed}
                onCheckedChange={(checked) => setIsConfirmed(checked === true)}
              />
              <label
                htmlFor="confirm-order"
                className="text-sm font-medium leading-none"
              >
                {stepsDictionary?.notes?.confirmLabel ?? "Mark as confirmed"}
              </label>
            </div>
          )}

          {hasForceConfirmRisk && (
            <div className="flex items-center gap-2">
              <Checkbox
                id="force-confirm-order"
                checked={useForceConfirmed}
                onCheckedChange={(checked) =>
                  setUseForceConfirmed(checked === true)
                }
              />
              <label
                htmlFor="force-confirm-order"
                className="text-sm font-medium leading-none"
              >
                {forceConfirmDictionary?.selectForcedLabel ??
                  "Create as Force Confirmed"}
              </label>
            </div>
          )}

          <Button
            data-testid="seller-create-order"
            onClick={() => {
              void handleOpenCreateDialog()
            }}
            disabled={
              isCreatingOrder ||
              isCreatingSplitOrders ||
              isRoutingForCreate ||
              !canCreateOrder
            }
            size="lg"
            className="w-full touch-manipulation"
          >
            {isCreatingOrder || isRoutingForCreate ? (
              <>
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
                {isRoutingForCreate
                  ? "Resolving route..."
                  : creatingButtonLabel}
              </>
            ) : (
              createButtonLabel
            )}
          </Button>

          {splitOrderSuggestionEnabled && isSplitPreviewLoading ? (
            <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Generating split order suggestion...
            </div>
          ) : null}

          {splitOrderSuggestionEnabled && splitPlan ? (
            <Alert>
              <AlertDescription className="space-y-2">
                <p className="font-medium">
                  Single-warehouse route is not available. Suggested split:{" "}
                  {splitPlan.splitCount} orders.
                </p>
                <p className="text-xs text-muted-foreground">
                  Combined delivery fees:{" "}
                  {formatAmount(splitPlan.totalDeliveryFee)}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsSplitDialogOpen(true)}
                  disabled={isCreatingOrder || isCreatingSplitOrders}
                >
                  {dialogsDictionary?.reviewSplitSuggestion ?? "Review split suggestion"}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <AlertDialog
            open={isCreateDialogOpen}
            onOpenChange={setIsCreateDialogOpen}
          >
            <AlertDialogContent className="max-h-[92vh] overflow-x-hidden overflow-y-auto border-0 bg-transparent p-0 shadow-none sm:max-w-2xl">
              <div className="relative overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-[linear-gradient(160deg,rgba(255,255,255,0.98),rgba(248,250,252,0.96))] p-3 shadow-[0_28px_90px_-40px_rgba(15,23,42,0.45)] backdrop-blur dark:border-slate-800/80 dark:bg-[linear-gradient(160deg,rgba(2,6,23,0.98),rgba(15,23,42,0.96))] dark:shadow-[0_28px_90px_-35px_rgba(0,0,0,0.8)] sm:p-5 md:rounded-[2rem] md:p-6">
                <div className="pointer-events-none absolute inset-x-8 top-0 h-24 rounded-b-[2rem] bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.16),transparent_70%)] dark:bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.2),transparent_72%)]" />
                <div className="pointer-events-none absolute -right-10 top-8 h-32 w-32 rounded-full bg-emerald-100/70 blur-3xl dark:bg-emerald-500/10" />
                <div className="pointer-events-none absolute -left-8 bottom-8 h-28 w-28 rounded-full bg-sky-100/70 blur-3xl dark:bg-sky-500/10" />

                <AlertDialogHeader className="relative space-y-3">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isSplitEditMode
                        ? splitGroupDictionary?.buttons?.confirmSingle ??
                          "Review changes"
                        : dialogsDictionary?.confirmCreate ??
                            "Confirm and create"}
                    </div>

                    <div className="space-y-2">
                      <AlertDialogTitle className="max-w-xl text-left font-serif text-xl tracking-tight text-slate-950 dark:text-slate-50 sm:text-2xl">
                        {isSplitEditMode
                          ? splitGroupDictionary?.dialogs?.singleTitle ??
                            dialogsDictionary?.editTitle ??
                            "Confirm order changes"
                          : dialogsDictionary?.createTitle ??
                            "Confirm order summary"}
                      </AlertDialogTitle>
                    </div>
                  </div>
                </AlertDialogHeader>

                <div className="relative mt-4 space-y-3 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3 shadow-sm shadow-slate-200/50 dark:border-slate-800/80 dark:bg-slate-950/60 dark:shadow-black/20">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg shadow-slate-300/50 dark:bg-slate-100 dark:text-slate-900 dark:shadow-black/20">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            {dialogsDictionary?.customer ?? "Customer"}
                          </p>
                          <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50 sm:text-base">
                            {baseCustomerInfo?.name ?? "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3 shadow-sm shadow-slate-200/50 dark:border-slate-800/80 dark:bg-slate-950/60 dark:shadow-black/20">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-200/80">
                          <MapPin className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            {dialogsDictionary?.city ?? "City"}
                          </p>
                          <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50 sm:text-base">
                            {routeContext?.city ?? "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-3 shadow-sm shadow-slate-200/50 dark:border-slate-800/80 dark:bg-slate-950/60 dark:shadow-black/20">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-lg shadow-sky-200/80">
                          <Package className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            {dialogsDictionary?.warehouse ?? "Warehouse"}
                          </p>
                          <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50 sm:text-base">
                            {routeContext?.routedWarehouseName ?? "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-amber-200/80 bg-[linear-gradient(135deg,rgba(255,251,235,0.95),rgba(255,255,255,0.95))] p-3 shadow-sm shadow-amber-100/70 dark:border-amber-500/30 dark:bg-[linear-gradient(135deg,rgba(120,53,15,0.18),rgba(15,23,42,0.55))] dark:shadow-black/20">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-700/80 dark:text-amber-300">
                            {dialogsDictionary?.deliveryFee ?? "Delivery fee"}
                          </p>
                          <p className="text-sm font-semibold text-slate-950 dark:text-slate-50 sm:text-base">
                            {formatAmount(deliveryFee)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-[1.5rem] border border-slate-200/80 bg-white/90 shadow-sm shadow-slate-200/60 dark:border-slate-800/80 dark:bg-slate-950/60 dark:shadow-black/20">
                    <div className="flex items-start gap-3 border-b border-slate-200/80 bg-slate-50/80 px-3 py-2.5 dark:border-slate-800/80 dark:bg-slate-900/60">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                          <ShoppingCart className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            {dialogsDictionary?.items ?? "Items"} · {formatNumber(totalItems)}
                          </p>
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            {itemLineCountLabel} in this order
                          </p>
                        </div>
                      </div>
                    </div>

                    <ul className="max-h-44 divide-y divide-slate-100 overflow-y-auto px-3 dark:divide-slate-800">
                      {cartItems.map((item) => (
                        <li
                          key={item.variantAssignmentId}
                          className="flex items-center justify-between gap-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                              {item.quantity}x {item.productName}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {item.variantDetails}
                            </p>
                          </div>
                          <div className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {formatAmount(item.customPrice * item.quantity)}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-emerald-200/80 bg-[linear-gradient(135deg,rgba(236,253,245,0.95),rgba(255,255,255,0.98))] p-3 shadow-sm shadow-emerald-100/80 dark:border-emerald-500/30 dark:bg-[linear-gradient(135deg,rgba(6,78,59,0.3),rgba(15,23,42,0.55))] dark:shadow-black/20">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700/80 dark:text-emerald-300">
                        {dialogsDictionary?.itemsTotal ?? "Items Total"}
                      </p>
                      <p className="mt-1 text-lg font-semibold text-slate-950 dark:text-slate-50 sm:text-xl">
                        {formatAmount(totalSellingPrice)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200/80 bg-[linear-gradient(135deg,rgba(236,253,245,0.95),rgba(255,255,255,0.98))] p-3 shadow-sm shadow-emerald-100/80 dark:border-emerald-500/30 dark:bg-[linear-gradient(135deg,rgba(6,78,59,0.3),rgba(15,23,42,0.55))] dark:shadow-black/20">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700/80 dark:text-emerald-300">
                        {dialogsDictionary?.profit ?? "Profit"}
                      </p>
                      <p
                        className={cn(
                          "mt-1 text-lg font-semibold sm:text-xl",
                          sellerProfit >= 0
                            ? "text-emerald-600 dark:text-emerald-300"
                            : "text-rose-600 dark:text-rose-300"
                        )}
                      >
                        {formatAmount(sellerProfit, {
                          signDisplay: "always",
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                <AlertDialogFooter className="relative mt-4 flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <AlertDialogCancel
                    disabled={isCreatingOrder}
                    className="w-full rounded-xl border-slate-300 bg-white/90 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800 sm:w-auto"
                  >
                    {dialogsDictionary?.cancel ?? "Cancel"}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    disabled={isCreatingOrder || isRoutingForCreate}
                    className="w-full rounded-xl border-0 bg-slate-950 px-5 text-white shadow-lg shadow-slate-300 transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:shadow-black/30 dark:hover:bg-slate-200 sm:w-auto"
                    onClick={(event) => {
                      event.preventDefault()
                      void handleCreateOrder()
                    }}
                  >
                    {isCreatingOrder
                      ? isSplitEditMode
                        ? splitGroupDictionary?.buttons?.savingDialog ?? "Saving..."
                        : dialogsDictionary?.creating ?? "Creating..."
                      : isRoutingForCreate
                        ? dialogsDictionary?.resolvingRoute ?? "Resolving route..."
                      : isSplitEditMode
                        ? splitGroupDictionary?.buttons?.confirmSingle ??
                          "Confirm and replace"
                          : "Create"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </div>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog
            open={isSplitDialogOpen}
            onOpenChange={setIsSplitDialogOpen}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {isSplitEditMode
                    ? splitGroupDictionary?.dialogs?.splitTitle ??
                      "Confirm replacement split orders"
                    : dialogsDictionary?.splitTitle ?? "Confirm split orders"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {isSplitEditMode
                    ? splitGroupDictionary?.dialogs?.splitDescription ??
                      "No single warehouse can fulfill this cart. Review the replacement split plan before saving."
                    : dialogsDictionary?.splitDescription ??
                      "No single warehouse can fulfill this cart. This plan creates multiple orders from different warehouses."}
                </AlertDialogDescription>
              </AlertDialogHeader>

              <div className="space-y-3 text-sm">
                <Alert className="border-amber-300 bg-amber-50 text-amber-900">
                  <AlertDescription className="text-xs">
                    {dialogsDictionary?.splitWarning ??
                      "Customer may receive separate deliveries and separate tracking updates for each split order."}
                  </AlertDescription>
                </Alert>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">
                      {dialogsDictionary?.city ?? "City"}
                    </p>
                    <p className="font-medium">
                      {splitPlan?.destinationCityName ??
                        routeContext?.city ??
                        "-"}
                    </p>
                  </div>
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">
                      {dialogsDictionary?.splitOrders ?? "Split orders"}
                    </p>
                    <p className="font-medium">{splitPlan?.splitCount ?? 0}</p>
                  </div>
                </div>

                <div className="max-h-56 space-y-2 overflow-y-auto rounded-md border p-2">
                  {splitPlan?.orders.map((order, index) => (
                    <div
                      key={`${order.warehouseId}-${index}`}
                      className="rounded-md border p-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium">{order.warehouseName}</p>
                        <Badge variant="secondary">
                          {order.itemCount} {dialogsDictionary?.itemsLabel ?? "items"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {dialogsDictionary?.splitDelivery ?? "Delivery"}: {formatAmount(order.deliveryFeeAmount)}
                        {order.orderTotal !== null
                          ? ` • ${dialogsDictionary?.splitTotal ?? "Total"}: ${formatAmount(order.orderTotal)}`
                          : ""}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">
                      {dialogsDictionary?.itemsTotal ?? "Items Total"}
                    </p>
                    <p className="font-semibold">
                      {splitPlan?.totalItemsSubtotal !== null &&
                      splitPlan?.totalItemsSubtotal !== undefined
                        ? formatAmount(splitPlan.totalItemsSubtotal)
                        : "-"}
                    </p>
                  </div>
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">
                      {dialogsDictionary?.delivery ?? "Delivery"}
                    </p>
                    <p className="font-semibold">
                      {formatAmount(splitPlan?.totalDeliveryFee ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-md border p-2">
                    <p className="text-xs text-muted-foreground">
                      {dialogsDictionary?.total ?? "Total"}
                    </p>
                    <p className="font-semibold text-primary">
                      {splitPlan?.totalItemsSubtotal !== null &&
                      splitPlan?.totalItemsSubtotal !== undefined
                        ? formatAmount(splitPlan.totalItemsSubtotal)
                        : "-"}
                    </p>
                  </div>
                </div>
              </div>

              <AlertDialogFooter>
                <AlertDialogCancel
                  disabled={isCreatingSplitOrders || isRoutingForCreate}
                >
                  {dialogsDictionary?.cancel ?? "Cancel"}
                </AlertDialogCancel>
                <AlertDialogAction
                  disabled={isCreatingSplitOrders || isRoutingForCreate}
                  onClick={(event) => {
                    event.preventDefault()
                    void handleCreateSplitOrders()
                  }}
                >
                  {isCreatingSplitOrders
                    ? isSplitEditMode
                      ? splitGroupDictionary?.buttons?.savingDialog ?? "Saving..."
                      : dialogsDictionary?.creatingSplit ?? "Creating split orders..."
                    : isSplitEditMode
                      ? splitGroupDictionary?.buttons?.confirmSplit ??
                        "Confirm and replace with split orders"
                      : dialogsDictionary?.confirmSplitCreate ??
                        "Confirm and create split orders"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}
    </div>
  )
}

function SearchInputIcon() {
  return (
    <svg
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  )
}
