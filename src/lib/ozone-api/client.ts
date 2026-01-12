/**
 * Ozone Express API Client
 *
 * This module provides a client for interacting with the Ozone Express delivery API.
 * All API credentials are stored encrypted in the DeliveryCompany model.
 *
 * @see /docs/OZONE_EXPRESS_API.md for API documentation
 */

// ============ Types ============

export interface OzoneCredentials {
  customerId: string
  apiKey: string
}

export interface OzoneParcelInput {
  /** Custom tracking number (optional - Ozone generates one if not provided) */
  trackingNumber?: string
  /** Full name of the recipient */
  receiverName: string
  /** Recipient's phone number */
  phone: string
  /** Ozone city ID */
  cityId: string | number
  /** Complete delivery address */
  address: string
  /** Special delivery instructions */
  note?: string
  /** COD amount in MAD */
  price: number
  /** Description of parcel contents */
  nature?: string
  /** 1 = from stock (warehouse), 0 = pickup required */
  stock?: 0 | 1
  /** 1 = Can open parcel, 2 = Do not open */
  canOpen?: 1 | 2
  /** 1 = Fragile, 0 = Normal */
  fragile?: 0 | 1
  /** 1 = Allow replacement, 0 = No replacement */
  allowReplace?: 0 | 1
  /** Product list with references and quantities */
  products?: Array<{ ref: string; qnty: number }>
}

export interface OzoneParcelData {
  "TRACKING-NUMBER"?: string
  RECEIVER?: string
  PHONE?: string
  CITY_ID?: string
  CITY_NAME?: string
  ADDRESS?: string
  PRICE?: string
  "DELIVERED-PRICE"?: string
  "RETURNED-PRICE"?: string
  "REFUSED-PRICE"?: string
}

export interface OzoneAddParcelResponse {
  "ADD-PARCEL": {
    CUSTOMER?: { RESULT: string; MESSAGE: string }
    RESULT: "SUCCESS" | "ERROR"
    MESSAGE: string
    "NEW-PARCEL"?: OzoneParcelData & { "TRACKING-NUMBER": string }
    "TRACKING-NUMBER"?: string // Sometimes directly here for errors
  }
}

// For backwards compatibility and parcel-info endpoint
export interface OzoneParcelResponse extends OzoneParcelData {
  "TRACKING-NUMBER": string
}

export interface OzoneDeliveryNoteResponse {
  ref: string
}

export interface OzoneTrackingEvent {
  status: string
  date: string
  location?: string
  note?: string
}

export interface OzoneApiError {
  error: string
  message: string
  code?: string
}

export type OzoneApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; rawResponse?: unknown }

// ============ Constants ============

const OZONE_BASE_URL = "https://api.ozonexpress.ma"
const OZONE_CLIENT_URL = "https://client.ozoneexpress.ma"

// ============ Helper Functions ============

/**
 * Parse Ozone credentials from encrypted JSON string
 */
export function parseOzoneCredentials(
  encryptedCredentials: string | null
): OzoneCredentials | null {
  if (!encryptedCredentials) return null

  try {
    const parsed = JSON.parse(encryptedCredentials)
    if (parsed.customerId && parsed.apiKey) {
      return {
        customerId: String(parsed.customerId),
        apiKey: String(parsed.apiKey),
      }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Build the API URL with credentials
 */
function buildApiUrl(credentials: OzoneCredentials, endpoint: string): string {
  return `${OZONE_BASE_URL}/customers/${credentials.customerId}/${credentials.apiKey}/${endpoint}`
}

/**
 * Make a POST request with form data and retry logic
 */
async function postFormData<T>(
  url: string,
  data: Record<string, string | number | undefined>,
  retries = 2,
  timeout = 30000
): Promise<OzoneApiResult<T>> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const formData = new FormData()

      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined && value !== null) {
          formData.append(key, String(value))
        }
      }

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(url, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      const responseText = await response.text()
      let responseData: unknown

      try {
        responseData = JSON.parse(responseText)
      } catch {
        // If not JSON, treat the whole response as an error message
        return {
          success: false,
          error: responseText || `HTTP ${response.status}`,
          rawResponse: responseText,
        }
      }

      // Check for error responses
      if (!response.ok) {
        const errorData = responseData as OzoneApiError
        return {
          success: false,
          error:
            errorData.message || errorData.error || `HTTP ${response.status}`,
          rawResponse: responseData,
        }
      }

      // Check if response contains error field
      if (
        responseData &&
        typeof responseData === "object" &&
        "error" in responseData
      ) {
        const errorData = responseData as OzoneApiError
        return {
          success: false,
          error: errorData.message || errorData.error,
          rawResponse: responseData,
        }
      }

      return { success: true, data: responseData as T }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Network error")

      // If it's an abort error (timeout) or network error, retry
      if (attempt < retries) {
        console.log(
          `Ozone API request failed (attempt ${attempt + 1}/${retries + 1}), retrying in ${1000 * Math.pow(2, attempt)}ms...`
        )
        // Exponential backoff: 1s, 2s, 4s...
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * Math.pow(2, attempt))
        )
        continue
      }
    }
  }

  return {
    success: false,
    error: lastError?.message || "Network error after retries",
  }
}

// ============ API Methods ============

/**
 * Create a new parcel in Ozone Express
 */
export async function createParcel(
  credentials: OzoneCredentials,
  input: OzoneParcelInput
): Promise<OzoneApiResult<OzoneParcelResponse>> {
  const url = buildApiUrl(credentials, "add-parcel")

  const formData: Record<string, string | number | undefined> = {
    "parcel-receiver": input.receiverName,
    "parcel-phone": input.phone,
    "parcel-city": input.cityId,
    "parcel-address": input.address,
    "parcel-price": input.price,
    "parcel-stock": input.stock ?? 1, // Default to stock (from warehouse)
  }

  // Optional fields
  if (input.trackingNumber) {
    formData["tracking-number"] = input.trackingNumber
  }
  if (input.note) {
    formData["parcel-note"] = input.note
  }
  if (input.nature) {
    formData["parcel-nature"] = input.nature
  }
  if (input.canOpen !== undefined) {
    formData["parcel-open"] = input.canOpen
  }
  if (input.fragile !== undefined) {
    formData["parcel-fragile"] = input.fragile
  }
  if (input.allowReplace !== undefined) {
    formData["parcel-replace"] = input.allowReplace
  }
  if (input.products && input.products.length > 0) {
    formData["products"] = JSON.stringify(input.products)
  }

  const response = await postFormData<OzoneAddParcelResponse>(url, formData)

  if (!response.success) {
    return response
  }

  // Handle the nested ADD-PARCEL response structure
  const addParcel = response.data["ADD-PARCEL"]

  if (addParcel.RESULT === "ERROR") {
    return {
      success: false,
      error: addParcel.MESSAGE || "Unknown Ozone API error",
      rawResponse: response.data,
    }
  }

  // Extract the tracking number from NEW-PARCEL (success case) or directly from addParcel
  const newParcel = addParcel["NEW-PARCEL"]
  const trackingNumber =
    newParcel?.["TRACKING-NUMBER"] || addParcel["TRACKING-NUMBER"]

  if (!trackingNumber) {
    return {
      success: false,
      error: "No tracking number returned from Ozone",
      rawResponse: response.data,
    }
  }

  // Use data from NEW-PARCEL if available, cast to OzoneParcelData
  const parcelData = (newParcel || {}) as OzoneParcelData

  return {
    success: true,
    data: {
      "TRACKING-NUMBER": trackingNumber,
      RECEIVER: String(parcelData.RECEIVER || ""),
      PHONE: String(parcelData.PHONE || ""),
      CITY_ID: String(parcelData.CITY_ID || ""),
      CITY_NAME: String(parcelData.CITY_NAME || ""),
      ADDRESS: String(parcelData.ADDRESS || ""),
      PRICE: String(parcelData.PRICE || "0"),
      "DELIVERED-PRICE": String(parcelData["DELIVERED-PRICE"] || "0"),
      "RETURNED-PRICE": String(parcelData["RETURNED-PRICE"] || "0"),
      "REFUSED-PRICE": String(parcelData["REFUSED-PRICE"] || "0"),
    },
  }
}

/**
 * Get parcel information
 */
export async function getParcelInfo(
  credentials: OzoneCredentials,
  trackingNumber: string
): Promise<OzoneApiResult<OzoneParcelResponse>> {
  const url = buildApiUrl(credentials, "parcel-info")

  return postFormData<OzoneParcelResponse>(url, {
    "tracking-number": trackingNumber,
  })
}

/**
 * Get parcel tracking history
 */
export async function getParcelTracking(
  credentials: OzoneCredentials,
  trackingNumber: string
): Promise<OzoneApiResult<OzoneTrackingEvent[]>> {
  const url = buildApiUrl(credentials, "tracking")

  return postFormData<OzoneTrackingEvent[]>(url, {
    "tracking-number": trackingNumber,
  })
}

/**
 * Get tracking for multiple parcels
 */
export async function getBulkTracking(
  credentials: OzoneCredentials,
  trackingNumbers: string[]
): Promise<OzoneApiResult<Record<string, OzoneTrackingEvent[]>>> {
  const url = buildApiUrl(credentials, "tracking")

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        "tracking-number": trackingNumbers,
      }),
    })

    const data = await response.json()

    if (!response.ok || data.error) {
      return {
        success: false,
        error: data.message || data.error || `HTTP ${response.status}`,
        rawResponse: data,
      }
    }

    return { success: true, data }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Network error",
    }
  }
}

// ============ Delivery Note (Bon de Livraison) Methods ============

/**
 * Create a new delivery note
 */
export async function createDeliveryNote(
  credentials: OzoneCredentials,
  retries = 2,
  timeout = 30000
): Promise<OzoneApiResult<OzoneDeliveryNoteResponse>> {
  const url = buildApiUrl(credentials, "add-delivery-note")
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(url, {
        method: "POST",
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      const responseText = await response.text()
      console.log("[Ozone] createDeliveryNote raw response:", responseText)

      let data: Record<string, unknown>
      try {
        data = JSON.parse(responseText)
      } catch {
        return {
          success: false,
          error: `Invalid JSON response: ${responseText}`,
        }
      }

      console.log("[Ozone] createDeliveryNote parsed:", JSON.stringify(data))

      if (!response.ok || data.error) {
        return {
          success: false,
          error:
            (data.message as string) ||
            (data.error as string) ||
            `HTTP ${response.status}`,
          rawResponse: data,
        }
      }

      // Handle possible nested response structure
      // Ozone returns: { "ADD-BL": { "NEW-BL": { "REF": "BL-...", "ID": 123 } } }
      const addBl = data["ADD-BL"] as Record<string, unknown> | undefined
      const newBl = addBl?.["NEW-BL"] as Record<string, unknown> | undefined
      const ref =
        (data.ref as string) ||
        (data.Ref as string) ||
        (data.REF as string) ||
        (newBl?.REF as string) ||
        (newBl?.ref as string) ||
        ((data["ADD-DELIVERY-NOTE"] as Record<string, unknown>)?.ref as string)

      if (!ref) {
        console.error(
          "[Ozone] No ref found in createDeliveryNote response:",
          data
        )
        return {
          success: false,
          error: "No delivery note reference returned",
          rawResponse: data,
        }
      }

      console.log("[Ozone] createDeliveryNote ref:", ref)
      return { success: true, data: { ref } }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Network error")

      if (attempt < retries) {
        console.log(
          `Ozone createDeliveryNote failed (attempt ${attempt + 1}/${retries + 1}), retrying...`
        )
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * Math.pow(2, attempt))
        )
        continue
      }
    }
  }

  return {
    success: false,
    error: lastError?.message || "Network error after retries",
  }
}

/**
 * Add parcels to a delivery note
 */
export async function addParcelsToDeliveryNote(
  credentials: OzoneCredentials,
  deliveryNoteRef: string,
  trackingNumbers: string[],
  retries = 2,
  timeout = 30000
): Promise<OzoneApiResult<{ success: boolean }>> {
  const url = buildApiUrl(credentials, "add-parcel-to-delivery-note")
  let lastError: Error | null = null

  console.log("[Ozone] addParcelsToDeliveryNote - ref:", deliveryNoteRef)
  console.log("[Ozone] addParcelsToDeliveryNote - trackings:", trackingNumbers)

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const formData = new FormData()
      formData.append("Ref", deliveryNoteRef)

      trackingNumbers.forEach((tracking, index) => {
        formData.append(`Codes[${index}]`, tracking)
      })

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(url, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      const responseText = await response.text()
      console.log(
        "[Ozone] addParcelsToDeliveryNote raw response:",
        responseText
      )

      let data: Record<string, unknown>
      try {
        data = JSON.parse(responseText)
      } catch {
        // Some APIs return empty or non-JSON on success
        if (response.ok) {
          console.log(
            "[Ozone] addParcelsToDeliveryNote - OK with non-JSON response"
          )
          return { success: true, data: { success: true } }
        }
        return {
          success: false,
          error: `Invalid JSON response: ${responseText}`,
        }
      }

      console.log(
        "[Ozone] addParcelsToDeliveryNote parsed:",
        JSON.stringify(data)
      )

      if (!response.ok || data.error) {
        return {
          success: false,
          error:
            (data.message as string) ||
            (data.error as string) ||
            `HTTP ${response.status}`,
          rawResponse: data,
        }
      }

      return { success: true, data: { success: true } }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Network error")

      if (attempt < retries) {
        console.log(
          `Ozone addParcelsToDeliveryNote failed (attempt ${attempt + 1}/${retries + 1}), retrying...`
        )
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * Math.pow(2, attempt))
        )
        continue
      }
    }
  }

  return {
    success: false,
    error: lastError?.message || "Network error after retries",
  }
}

/**
 * Save/finalize a delivery note
 */
export async function saveDeliveryNote(
  credentials: OzoneCredentials,
  deliveryNoteRef: string
): Promise<OzoneApiResult<{ success: boolean }>> {
  const url = buildApiUrl(credentials, "save-delivery-note")

  console.log("[Ozone] saveDeliveryNote - ref:", deliveryNoteRef)
  const result = await postFormData<{ success: boolean }>(url, {
    Ref: deliveryNoteRef,
  })
  console.log("[Ozone] saveDeliveryNote result:", JSON.stringify(result))

  return result
}

/**
 * Get delivery note PDF URLs
 */
export function getDeliveryNotePdfUrls(deliveryNoteRef: string) {
  return {
    standard: `${OZONE_CLIENT_URL}/pdf-delivery-note?dn-ref=${deliveryNoteRef}`,
    labelsA4: `${OZONE_CLIENT_URL}/pdf-delivery-note-tickets?dn-ref=${deliveryNoteRef}`,
    labels10x10: `${OZONE_CLIENT_URL}/pdf-delivery-note-tickets-4-4?dn-ref=${deliveryNoteRef}`,
  }
}

// ============ Batch Operations ============

/**
 * Create multiple parcels and optionally group them in a delivery note
 */
export async function createParcelsWithDeliveryNote(
  credentials: OzoneCredentials,
  parcels: OzoneParcelInput[],
  options?: {
    createDeliveryNote?: boolean
    onParcelCreated?: (
      parcel: OzoneParcelInput,
      result: OzoneApiResult<OzoneParcelResponse>,
      index: number
    ) => void
  }
): Promise<{
  results: Array<{
    input: OzoneParcelInput
    result: OzoneApiResult<OzoneParcelResponse>
  }>
  deliveryNote?: {
    ref: string
    pdfUrls: ReturnType<typeof getDeliveryNotePdfUrls>
  }
  summary: {
    total: number
    success: number
    failed: number
  }
}> {
  const results: Array<{
    input: OzoneParcelInput
    result: OzoneApiResult<OzoneParcelResponse>
  }> = []

  const successfulTrackingNumbers: string[] = []

  // Create parcels one by one
  for (let i = 0; i < parcels.length; i++) {
    const parcel = parcels[i]
    const result = await createParcel(credentials, parcel)

    results.push({ input: parcel, result })

    if (result.success) {
      successfulTrackingNumbers.push(result.data["TRACKING-NUMBER"])
    }

    // Callback for progress updates
    options?.onParcelCreated?.(parcel, result, i)

    // Small delay to avoid rate limiting
    if (i < parcels.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }

  const summary = {
    total: parcels.length,
    success: successfulTrackingNumbers.length,
    failed: parcels.length - successfulTrackingNumbers.length,
  }

  // Create delivery note if requested and we have successful parcels
  let deliveryNote:
    | {
        ref: string
        pdfUrls: ReturnType<typeof getDeliveryNotePdfUrls>
      }
    | undefined

  if (options?.createDeliveryNote && successfulTrackingNumbers.length > 0) {
    // Step 1: Create delivery note
    const createResult = await createDeliveryNote(credentials)
    if (createResult.success) {
      const ref = createResult.data.ref

      // Step 2: Add parcels to delivery note
      const addResult = await addParcelsToDeliveryNote(
        credentials,
        ref,
        successfulTrackingNumbers
      )

      if (addResult.success) {
        // Step 3: Save delivery note
        const saveResult = await saveDeliveryNote(credentials, ref)

        if (saveResult.success) {
          deliveryNote = {
            ref,
            pdfUrls: getDeliveryNotePdfUrls(ref),
          }
        }
      }
    }
  }

  return { results, deliveryNote, summary }
}

// ============ Utility Functions ============

/**
 * Extract Ozone city ID from DeliveryFee reference
 * Reference format: OZN-{REF}-{cityId}
 */
export function extractOzoneCityIdFromReference(
  reference: string | null
): string | null {
  if (!reference) return null

  // Match pattern: OZN-XXX-123 where 123 is the city ID
  const match = reference.match(/^OZN-[^-]+-(\d+)$/)
  return match ? match[1] : null
}

/**
 * Validate Ozone credentials by making a test API call
 */
export async function validateCredentials(
  credentials: OzoneCredentials
): Promise<OzoneApiResult<{ valid: boolean }>> {
  // Try to create a delivery note (doesn't cost anything and validates credentials)
  const result = await createDeliveryNote(credentials)

  if (result.success) {
    // We successfully created a delivery note, credentials are valid
    // Note: This creates an empty BL that will be auto-cleaned by Ozone
    return { success: true, data: { valid: true } }
  }

  return {
    success: false,
    error: result.error,
    rawResponse: result.rawResponse,
  }
}
