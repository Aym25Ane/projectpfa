/**
 * Delivery Client Factory
 *
 * Provides a unified interface for interacting with different delivery company APIs.
 * Currently supports: Ozone Express (OZN/OZONE) and G-LOG (GLOG).
 *
 * Each company has different API formats, but this factory normalizes them into
 * a consistent interface for the delivery actions layer.
 */

import type { OzoneCredentials } from "@/lib/ozone-api"
import type { GlogCredentials } from "@/lib/glog-api"

import {
  createParcel,
  getParcelInfo,
  parseOzoneCredentials,
  extractOzoneCityIdFromReference,
  createDeliveryNote,
  addParcelsToDeliveryNote,
  saveDeliveryNote,
  getDeliveryNotePdfUrls,
} from "@/lib/ozone-api"

import {
  createOrder as glogCreateOrder,
  getCities as glogGetCities,
  parseGlogCredentials,
} from "@/lib/glog-api"

// ============ Unified Types ============

export interface DeliveryCredentials {
  companyCode: string
  ozone?: OzoneCredentials
  glog?: GlogCredentials
}

export interface CreateParcelInput {
  /** Our order number — used as tracking/reference */
  orderNumber: string
  /** Recipient name */
  receiverName: string
  /** Recipient phone */
  phone: string
  /** External city ID (Ozone) or city name (G-LOG) */
  cityRef: string
  /** Delivery address */
  address: string
  /** COD amount */
  price: number
  /** Delivery note / special instructions */
  note?: string
  /** Description of contents */
  nature?: string
  /** Product list */
  products?: Array<{ ref: string; qnty: number }>
}

export interface CreateParcelResult {
  trackingNumber: string
  existed: boolean
}

export interface DeliveryNoteResult {
  ref: string
  pdfUrls: {
    standard: string
    labelsA4: string
    labels10x10: string
  }
}

export type DeliveryApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

// ============ Credential Parsing ============

/**
 * Parse delivery credentials based on company code.
 * Returns typed credentials or null if invalid.
 */
export function parseDeliveryCredentials(
  companyCode: string,
  apiKeyEncrypted: string | null
): DeliveryCredentials | null {
  const code = companyCode.toUpperCase()

  switch (code) {
    case "OZN":
    case "OZONE": {
      const ozone = parseOzoneCredentials(apiKeyEncrypted)
      if (!ozone) return null
      return { companyCode: code, ozone }
    }
    case "GLOG": {
      const glog = parseGlogCredentials(apiKeyEncrypted)
      if (!glog) return null
      return { companyCode: code, glog }
    }
    default:
      return null
  }
}

// ============ Unified API Operations ============

/**
 * Check if a parcel already exists in the delivery system.
 * Returns the tracking number if found, null otherwise.
 */
export async function checkExistingParcel(
  credentials: DeliveryCredentials,
  orderNumber: string
): Promise<{ exists: boolean; trackingNumber: string | null }> {
  const code = credentials.companyCode.toUpperCase()

  switch (code) {
    case "OZN":
    case "OZONE": {
      if (!credentials.ozone) {
        return { exists: false, trackingNumber: null }
      }
      const result = await getParcelInfo(credentials.ozone, orderNumber)
      if (result.success && result.data?.["TRACKING-NUMBER"]) {
        return {
          exists: true,
          trackingNumber: result.data["TRACKING-NUMBER"],
        }
      }
      return { exists: false, trackingNumber: null }
    }
    case "GLOG": {
      // G-LOG generates its own tracking codes, so we can't look up by our order number.
      // The DB-level check in sendOrdersToDelivery already prevents true duplicates.
      // G-LOG's own duplicate code_suivi rejection serves as the final safety net.
      return { exists: false, trackingNumber: null }
    }
    default:
      return { exists: false, trackingNumber: null }
  }
}

/**
 * Create a parcel/order in the delivery company system.
 * Returns the tracking number.
 */
export async function createDeliveryParcel(
  credentials: DeliveryCredentials,
  input: CreateParcelInput
): Promise<DeliveryApiResult<CreateParcelResult>> {
  const code = credentials.companyCode.toUpperCase()

  switch (code) {
    case "OZN":
    case "OZONE": {
      if (!credentials.ozone) {
        return { success: false, error: "Ozone credentials not available" }
      }

      // First check if parcel already exists
      const existing = await checkExistingParcel(credentials, input.orderNumber)
      if (existing.exists && existing.trackingNumber) {
        console.log(
          `Order ${input.orderNumber}: Found existing parcel in Ozone with tracking ${existing.trackingNumber}`
        )
        return {
          success: true,
          data: {
            trackingNumber: existing.trackingNumber,
            existed: true,
          },
        }
      }

      const result = await createParcel(credentials.ozone, {
        trackingNumber: input.orderNumber,
        receiverName: input.receiverName,
        phone: input.phone,
        cityId: input.cityRef,
        address: input.address,
        price: input.price,
        note: input.note,
        nature: input.nature,
        stock: 1,
        products: input.products,
      })

      if (!result.success) {
        return { success: false, error: result.error }
      }

      const trackingNumber = result.data["TRACKING-NUMBER"]
      if (!trackingNumber) {
        return {
          success: false,
          error: "No tracking number returned from Ozone",
        }
      }

      return {
        success: true,
        data: { trackingNumber, existed: false },
      }
    }

    case "GLOG": {
      if (!credentials.glog) {
        return { success: false, error: "G-LOG credentials not available" }
      }

      // First check if order already exists in G-LOG
      const existing = await checkExistingParcel(credentials, input.orderNumber)
      if (existing.exists && existing.trackingNumber) {
        console.log(
          `Order ${input.orderNumber}: Found existing order in G-LOG with tracking ${existing.trackingNumber}`
        )
        return {
          success: true,
          data: {
            trackingNumber: existing.trackingNumber,
            existed: true,
          },
        }
      }

      // G-LOG uses city name (not ID) and code_suivi as tracking
      const result = await glogCreateOrder(credentials.glog, {
        codeSuivi: input.orderNumber,
        destinataire: input.receiverName,
        telephone: input.phone,
        adresse: input.address,
        prix: input.price,
        ville: input.cityRef, // G-LOG uses city name directly
        marchandise: input.nature || `Commande ${input.orderNumber}`,
        qte: input.products
          ? input.products.reduce((sum, p) => sum + p.qnty, 0)
          : 1,
        peutOuvrir: true,
        change: false,
      })

      if (!result.success) {
        return { success: false, error: result.error }
      }

      // G-LOG generates its own tracking code (code_suivi) — use it
      return {
        success: true,
        data: {
          trackingNumber: result.data.codeSuivi,
          existed: false,
        },
      }
    }

    default:
      return {
        success: false,
        error: `Unsupported delivery company: ${credentials.companyCode}`,
      }
  }
}

/**
 * Create a delivery note (BL) for a batch of orders.
 * Only supported by Ozone Express — G-LOG does not have this concept.
 */
export async function createDeliveryNoteBatch(
  credentials: DeliveryCredentials,
  trackingNumbers: string[]
): Promise<DeliveryApiResult<DeliveryNoteResult>> {
  const code = credentials.companyCode.toUpperCase()

  switch (code) {
    case "OZN":
    case "OZONE": {
      if (!credentials.ozone) {
        return { success: false, error: "Ozone credentials not available" }
      }

      // Step 1: Create empty BL
      const blResult = await createDeliveryNote(credentials.ozone)
      if (!blResult.success) {
        return {
          success: false,
          error: `Failed to create delivery note: ${blResult.error}`,
        }
      }

      const ref = blResult.data.ref

      // Step 2: Add parcels
      const addResult = await addParcelsToDeliveryNote(
        credentials.ozone,
        ref,
        trackingNumbers
      )
      if (!addResult.success) {
        return {
          success: false,
          error: `BL created (${ref}) but failed to add parcels: ${addResult.error}`,
        }
      }

      // Step 3: Save/finalize
      const saveResult = await saveDeliveryNote(credentials.ozone, ref)
      if (!saveResult.success) {
        return {
          success: false,
          error: `BL created but failed to finalize: ${saveResult.error}`,
        }
      }

      return {
        success: true,
        data: {
          ref,
          pdfUrls: getDeliveryNotePdfUrls(ref),
        },
      }
    }

    case "GLOG":
      // G-LOG does not support delivery notes / BL
      return {
        success: false,
        error:
          "G-LOG does not support delivery notes (Bon de Livraison). Orders are processed individually.",
      }

    default:
      return {
        success: false,
        error: `Unsupported delivery company: ${credentials.companyCode}`,
      }
  }
}

/**
 * Get the external city reference for a delivery fee.
 * For Ozone: numeric city ID from externalCityId or reference pattern.
 * For G-LOG: city name (used directly as ville parameter).
 */
export function getExternalCityRef(
  companyCode: string,
  deliveryFee: {
    externalCityId?: string | null
    reference: string
    city: string
  }
): string | null {
  const code = companyCode.toUpperCase()

  switch (code) {
    case "OZN":
    case "OZONE":
      // Ozone uses numeric city IDs
      return (
        deliveryFee.externalCityId ||
        extractOzoneCityIdFromReference(deliveryFee.reference)
      )

    case "GLOG":
      // G-LOG's ville field requires the city NAME (text), not numeric ID.
      // Always use the city name from deliveryFee.
      return deliveryFee.city || null

    default:
      return deliveryFee.externalCityId || null
  }
}

/**
 * Check if a delivery company supports delivery notes (BL) via its own API.
 * @deprecated Use `canGenerateBL(blMode)` instead for full BL mode awareness.
 */
export function supportsDeliveryNotes(companyCode: string): boolean {
  const code = companyCode.toUpperCase()
  return code === "OZN" || code === "OZONE"
}

/**
 * Check if a delivery company can have BL documents generated.
 * Supports both API-based BL (Ozone) and self-generated BL (G-LOG, etc.).
 */
export function canGenerateBL(
  blMode: "COMPANY_API" | "SELF_GENERATED" | "NONE"
): boolean {
  return blMode === "COMPANY_API" || blMode === "SELF_GENERATED"
}

/**
 * Check if a delivery company uses self-generated BL (our internal PDF generator).
 */
export function usesSelfGeneratedBL(
  blMode: "COMPANY_API" | "SELF_GENERATED" | "NONE"
): boolean {
  return blMode === "SELF_GENERATED"
}

// ============ City Operations ============

export interface DeliveryCity {
  id: string
  name: string
}

/**
 * Fetch available cities from the delivery company API.
 * Returns a normalized list of { id, name } for each company.
 */
export async function getDeliveryCities(
  credentials: DeliveryCredentials
): Promise<DeliveryApiResult<DeliveryCity[]>> {
  const code = credentials.companyCode.toUpperCase()

  switch (code) {
    case "OZN":
    case "OZONE": {
      // Ozone cities are fetched via public API (no auth needed)
      try {
        const response = await fetch("https://api.ozonexpress.ma/cities")
        const data = await response.json()

        if (!data.CITIES) {
          return { success: false, error: "Invalid Ozone cities response" }
        }

        const cities: DeliveryCity[] = Object.entries(data.CITIES).map(
          ([id, cityData]: [string, unknown]) => ({
            id,
            name: (cityData as { NAME: string }).NAME,
          })
        )

        return { success: true, data: cities }
      } catch (error) {
        return {
          success: false,
          error:
            error instanceof Error ? error.message : "Failed to fetch cities",
        }
      }
    }

    case "GLOG": {
      if (!credentials.glog) {
        return { success: false, error: "G-LOG credentials not available" }
      }

      const result = await glogGetCities(credentials.glog)
      if (!result.success) {
        return { success: false, error: result.error }
      }

      const cities: DeliveryCity[] = result.data.map((city) => ({
        id: String(city.id),
        name: city.text,
      }))

      return { success: true, data: cities }
    }

    default:
      return {
        success: false,
        error: `Unsupported delivery company: ${credentials.companyCode}`,
      }
  }
}
