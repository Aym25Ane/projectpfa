/**
 * Delivery Webhook Types
 *
 * Type definitions for delivery company webhook integrations
 */

import type { InternalDeliveryStatus } from "@prisma/client"

// ============================================================================
// Generic Webhook Types
// ============================================================================

/**
 * Standardized webhook payload after parsing company-specific formats
 */
export interface DeliveryStatusUpdate {
  // Identifiers - at least one required
  trackingNumber?: string
  externalOrderId?: string

  // Status information
  externalStatusCode: string
  statusDescription?: string

  // Timestamp
  timestamp: Date

  // Location (optional)
  location?: string
  latitude?: number
  longitude?: number

  // Additional metadata
  notes?: string
  rawPayload?: Record<string, unknown>
}

/**
 * Result of processing a webhook
 */
export interface WebhookProcessingResult {
  success: boolean
  deliveryOrderId?: string
  previousStatus?: InternalDeliveryStatus
  newStatus?: InternalDeliveryStatus
  error?: string
  errorCode?: WebhookErrorCode
}

/**
 * Error codes for webhook processing
 */
export type WebhookErrorCode =
  | "INVALID_SIGNATURE"
  | "INVALID_PAYLOAD"
  | "COMPANY_NOT_FOUND"
  | "ORDER_NOT_FOUND"
  | "STATUS_NOT_FOUND"
  | "MAPPING_NOT_FOUND"
  | "PROCESSING_ERROR"
  | "DUPLICATE_UPDATE"

// ============================================================================
// Company-Specific Payload Types
// ============================================================================

/**
 * Ozone Express webhook payload
 * Based on their actual API documentation:
 * {
 *   "orderId": "Code de suivi" (tracking code),
 *   "orderStatus": "Code Du Statut actuel" (current status code),
 *   "situation": "Code Du Situation" (situation code),
 *   "note": "Commentaire" (comment/note)
 * }
 */
export interface OzoneWebhookPayload {
  orderId: string // Tracking number / code de suivi
  orderStatus: string // Status code like "DELIVERED", "IN_PROGRESS"
  situation?: string // Situation code (additional status detail)
  note?: string // Comment/note from delivery agent
}

/**
 * Generic webhook payload for unknown companies
 */
export interface GenericWebhookPayload {
  [key: string]: unknown
}

// ============================================================================
// Webhook Configuration
// ============================================================================

/**
 * Company-specific webhook configuration
 */
export interface WebhookConfig {
  companyCode: string

  // Signature validation
  signatureHeader?: string // Header name for signature (e.g., "X-Signature")
  signatureAlgorithm?: "sha256" | "sha512" | "md5"
  signatureEncoding?: "hex" | "base64"

  // Payload format
  payloadFormat?: "json" | "form-urlencoded"

  // Field mappings for parsing
  fieldMappings?: {
    trackingNumber?: string | string[] // Path to tracking number in payload
    externalOrderId?: string | string[]
    statusCode?: string | string[]
    timestamp?: string | string[]
    location?: string | string[]
  }
}

/**
 * Default webhook configurations per company
 */
export const WEBHOOK_CONFIGS: Record<string, WebhookConfig> = {
  OZN: {
    companyCode: "OZN",
    signatureHeader: "X-Ozone-Signature",
    signatureAlgorithm: "sha256",
    signatureEncoding: "hex",
    payloadFormat: "json",
    fieldMappings: {
      trackingNumber: ["orderId"], // Code de suivi
      externalOrderId: ["orderId"],
      statusCode: ["orderStatus"], // Code Du Statut actuel
      // Note: 'situation' and 'note' are also available
    },
  },
  // Add more company configs as needed
}

/**
 * Get webhook config for a company code
 */
export function getWebhookConfig(companyCode: string): WebhookConfig {
  return (
    WEBHOOK_CONFIGS[companyCode.toUpperCase()] ?? {
      companyCode: companyCode.toUpperCase(),
      signatureHeader: "X-Webhook-Signature",
      signatureAlgorithm: "sha256",
      signatureEncoding: "hex",
      payloadFormat: "json",
    }
  )
}
