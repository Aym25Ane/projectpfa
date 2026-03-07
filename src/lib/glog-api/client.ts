/**
 * G-LOG Delivery API Client
 *
 * This module provides a client for interacting with the G-LOG delivery API.
 * API credentials are stored as a Special-Token in the DeliveryCompany model.
 *
 * G-LOG uses a token-based auth with the header "Special-Token".
 * Base URL: https://app.glog.ma/api/client
 */

// ============ Types ============

export interface GlogCredentials {
  specialToken: string
}

export interface GlogOrderInput {
  /** Unique tracking code (code_suivi) */
  codeSuivi: string
  /** Recipient name */
  destinataire: string
  /** Recipient phone (10-15 digits) */
  telephone: string
  /** Delivery address */
  adresse: string
  /** COD amount */
  prix: number
  /** City name (must exist in G-LOG system) */
  ville: string
  /** Product description */
  marchandise: string
  /** Quantity */
  qte: number
  /** Allow opening package */
  peutOuvrir: boolean
  /** Is this an exchange */
  change: boolean
}

export interface GlogCity {
  id: number
  text: string
}

export interface GlogStatus {
  id: number
  title: string
}

export interface GlogApiResponse<T> {
  type: "success" | "error"
  message: string
  data: T
}

export interface GlogLastStatusResponse {
  type: "success" | "error"
  data: {
    "Code Suivi": string
    "Client Nom": string
    "Client Adresse": string
    "Client Téléphone": string
    "Last Status": {
      Status: string
      Date: string
      Commentaire: string | null
      "Reporté Le": string | null
    }
  }
  message: string
}

export interface GlogWebhookPayload {
  reference: string // Tracking number / code_suivi
  status: string // Status name (e.g., "LIVRÉ", "Nouvelle")
  reporter: string // Date of update (format: d-m-Y)
  comment: string | null // Optional comment
}

export interface GlogErrorResponse {
  type: "error"
  message: string
  errors?: Record<string, string[]>
}

export type GlogApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; rawResponse?: unknown }

// ============ Constants ============

const GLOG_BASE_URL = "https://app.glog.ma/api/client"

// ============ Helper Functions ============

/**
 * Format a G-LOG error response into a human-readable string.
 * G-LOG returns field-level errors like: { errors: { code_suivi: ["..."] } }
 */
function formatGlogError(errorData: GlogErrorResponse): string {
  const parts: string[] = []

  if (errorData.message) {
    parts.push(errorData.message)
  }

  // Append field-level validation errors
  if (errorData.errors && typeof errorData.errors === "object") {
    for (const [field, messages] of Object.entries(errorData.errors)) {
      if (Array.isArray(messages)) {
        parts.push(`${field}: ${messages.join(", ")}`)
      }
    }
  }

  return parts.join(" — ") || "Unknown G-LOG error"
}

/**
 * Parse G-LOG credentials from encrypted JSON string
 * Stored as: {"specialToken": "..."}
 */
export function parseGlogCredentials(
  encryptedCredentials: string | null
): GlogCredentials | null {
  if (!encryptedCredentials) return null

  try {
    const parsed = JSON.parse(encryptedCredentials)
    if (parsed.specialToken) {
      return {
        specialToken: String(parsed.specialToken),
      }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Make a GET request to G-LOG API with retry logic
 */
async function glogGet<T>(
  endpoint: string,
  token: string,
  params?: Record<string, string>,
  retries = 2,
  timeout = 30000
): Promise<GlogApiResult<T>> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const url = new URL(`${GLOG_BASE_URL}/${endpoint}`)
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          url.searchParams.set(key, value)
        }
      }

      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          "Special-Token": token,
        },
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      const responseText = await response.text()
      let responseData: unknown

      try {
        responseData = JSON.parse(responseText)
      } catch {
        return {
          success: false,
          error: responseText || `HTTP ${response.status}`,
          rawResponse: responseText,
        }
      }

      if (!response.ok) {
        const errorData = responseData as GlogErrorResponse
        return {
          success: false,
          error: errorData.message || `HTTP ${response.status}`,
          rawResponse: responseData,
        }
      }

      return { success: true, data: responseData as T }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Network error")

      if (attempt < retries) {
        console.log(
          `G-LOG GET ${endpoint} failed (attempt ${attempt + 1}/${retries + 1}), retrying in ${1000 * Math.pow(2, attempt)}ms...`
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
 * Make a POST request to G-LOG API with JSON body and retry logic
 */
async function glogPost<T>(
  endpoint: string,
  token: string,
  body: Record<string, unknown>,
  retries = 2,
  timeout = 30000
): Promise<GlogApiResult<T>> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeout)

      const response = await fetch(`${GLOG_BASE_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Special-Token": token,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      const responseText = await response.text()
      let responseData: unknown

      try {
        responseData = JSON.parse(responseText)
      } catch {
        return {
          success: false,
          error: responseText || `HTTP ${response.status}`,
          rawResponse: responseText,
        }
      }

      if (!response.ok) {
        const errorData = responseData as GlogErrorResponse
        return {
          success: false,
          error: formatGlogError(errorData),
          rawResponse: responseData,
        }
      }

      // Check for error type in response (G-LOG returns 200 with type: "error")
      if (
        responseData &&
        typeof responseData === "object" &&
        "type" in responseData &&
        (responseData as Record<string, unknown>).type === "error"
      ) {
        const errorData = responseData as GlogErrorResponse
        return {
          success: false,
          error: formatGlogError(errorData),
          rawResponse: responseData,
        }
      }

      return { success: true, data: responseData as T }
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Network error")

      if (attempt < retries) {
        console.log(
          `G-LOG POST ${endpoint} failed (attempt ${attempt + 1}/${retries + 1}), retrying in ${1000 * Math.pow(2, attempt)}ms...`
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

// ============ API Methods ============

/**
 * Get available statuses from G-LOG
 */
export async function getStatuses(
  credentials: GlogCredentials
): Promise<GlogApiResult<GlogStatus[]>> {
  const result = await glogGet<GlogApiResponse<GlogStatus[]>>(
    "get/list-status",
    credentials.specialToken
  )

  if (!result.success) return result

  return { success: true, data: result.data.data }
}

/**
 * Get available cities from G-LOG
 */
export async function getCities(
  credentials: GlogCredentials
): Promise<GlogApiResult<GlogCity[]>> {
  const result = await glogGet<GlogApiResponse<GlogCity[]>>(
    "get/list-villes",
    credentials.specialToken
  )

  if (!result.success) return result

  return { success: true, data: result.data.data }
}

/**
 * Create a new order (commande) in G-LOG
 */
export async function createOrder(
  credentials: GlogCredentials,
  input: GlogOrderInput
): Promise<GlogApiResult<{ codeSuivi: string }>> {
  const body = {
    code_suivi: input.codeSuivi,
    destinataire: input.destinataire,
    telephone: input.telephone,
    adresse: input.adresse,
    prix: input.prix,
    ville: input.ville,
    marchandise: input.marchandise,
    qte: input.qte,
    peut_ouvrir: input.peutOuvrir,
    change: input.change,
  }

  // G-LOG create response: { type: "success", data: "<tracking_code>", message: "..." }
  const result = await glogPost<{ type: string; data: string; message: string }>(
    "post/store-commande",
    credentials.specialToken,
    body
  )

  if (!result.success) return result

  // G-LOG generates its own tracking code (code_suivi) — returned in `data`
  const glogTrackingCode = result.data.data
  if (!glogTrackingCode || typeof glogTrackingCode !== "string") {
    return {
      success: false,
      error: "G-LOG did not return a tracking code",
      rawResponse: result.data,
    }
  }

  return {
    success: true,
    data: { codeSuivi: glogTrackingCode },
  }
}

/**
 * Get the last status of an order
 */
export async function getLastStatus(
  credentials: GlogCredentials,
  codeSuivi: string
): Promise<GlogApiResult<GlogLastStatusResponse>> {
  const result = await glogGet<GlogLastStatusResponse>(
    "get/last-status",
    credentials.specialToken,
    { code_suivi: codeSuivi }
  )

  if (!result.success) return result

  // Check for error type
  if (result.data.type === "error") {
    return {
      success: false,
      error: result.data.message || "Order not found",
      rawResponse: result.data,
    }
  }

  return { success: true, data: result.data }
}

/**
 * Validate G-LOG credentials by fetching status list
 */
export async function validateCredentials(
  credentials: GlogCredentials
): Promise<GlogApiResult<{ valid: boolean }>> {
  const result = await getStatuses(credentials)

  if (result.success) {
    return { success: true, data: { valid: true } }
  }

  return {
    success: false,
    error: result.error,
    rawResponse: result.rawResponse,
  }
}
