import { format, formatDistanceToNow } from "date-fns"
import { arSA, enUS, fr } from "date-fns/locale"

import type { DeliveryDictionary } from "../_components/delivery-i18n-provider"
import type { LocaleType } from "@/types"

import { DELIVERY_STATUS_CONFIG } from "@/constants/delivery-status"

const ERROR_KEY_MAP: Record<string, keyof DeliveryDictionary["errors"]> = {
  Unauthorized: "unauthorized",
  "Delivery personnel profile not found": "profileNotFound",
  "No profile found": "noProfileFound",
  "Failed to load data": "loadData",
  "Failed to load delivery details": "loadDeliveryDetails",
  "Error looking up barcode": "barcodeLookup",
  "No delivery found for this barcode": "noBarcodeResult",
  "No parcel found for this barcode": "noBarcodeResult",
  "This parcel has already been picked up": "parcelAlreadyPickedUp",
  "This parcel is no longer waiting for pickup": "parcelNoLongerWaiting",
  "No camera found": "cameraNotFound",
  "Could not access camera. Please ensure camera permissions are granted.":
    "cameraAccess",
}

export function formatDeliveryCopy(
  template: string,
  values: Record<string, string | number>
) {
  return Object.entries(values).reduce(
    (output, [key, value]) => output.replaceAll(`{${key}}`, String(value)),
    template
  )
}

export function translateDeliveryError(
  value: string | null | undefined,
  dictionary: DeliveryDictionary
) {
  if (!value) {
    return dictionary.errors.loadData
  }

  const mappedKey = ERROR_KEY_MAP[value]
  if (mappedKey) {
    return dictionary.errors[mappedKey]
  }

  return value
}

export function getDeliveryDateFnsLocale(locale: LocaleType | string) {
  if (locale.startsWith("fr")) return fr
  if (locale.startsWith("ar")) return arSA
  return enUS
}

export function formatDeliveryRelativeTime(
  value: string | Date | null | undefined,
  locale: LocaleType | string,
  dictionary: DeliveryDictionary
) {
  if (!value) return dictionary.common.justNow

  try {
    return formatDistanceToNow(new Date(value), {
      addSuffix: true,
      locale: getDeliveryDateFnsLocale(locale),
    })
  } catch {
    return dictionary.common.justNow
  }
}

export function formatDeliveryDate(
  value: string | Date,
  locale: LocaleType | string,
  datePattern = "MMM d, yyyy"
) {
  return format(new Date(value), datePattern, {
    locale: getDeliveryDateFnsLocale(locale),
  })
}

export function getLocalizedDeliveryStatusLabel(
  status: string,
  locale: LocaleType | string,
  dictionary: DeliveryDictionary
) {
  const translated = dictionary.statusLabels[
    status as keyof DeliveryDictionary["statusLabels"]
  ]

  if (translated) {
    return translated
  }

  const config = DELIVERY_STATUS_CONFIG[status as keyof typeof DELIVERY_STATUS_CONFIG]
  if (!config) {
    return status
  }

  if (locale.startsWith("fr")) {
    return config.nameFr
  }

  return config.name
}
