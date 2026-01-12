/**
 * Test Delivery Webhook Script
 *
 * This script tests the delivery webhook endpoint by simulating
 * a status update from Ozone Express.
 *
 * Usage:
 *   npx ts-node scripts/test-delivery-webhook.ts
 *
 * Prerequisites:
 *   - Delivery company with code 'OZN' must exist
 *   - At least one DeliveryOrder with a tracking number must exist
 */

import crypto from "crypto"

// Configuration
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
const COMPANY_CODE = "OZN" // Ozone Express

/**
 * Ozone webhook payload format:
 * {
 *   "orderId": "Code de suivi" (tracking code),
 *   "orderStatus": "Code Du Statut actuel" (current status code),
 *   "situation": "Code Du Situation" (situation code),
 *   "note": "Commentaire" (comment/note)
 * }
 */
interface OzoneTestPayload {
  orderId: string // Tracking number / code de suivi
  orderStatus: string // Status code
  situation?: string // Situation code
  note?: string // Comment
}

async function testWebhook(
  payload: OzoneTestPayload,
  webhookSecret?: string
): Promise<void> {
  const endpoint = `${BASE_URL}/api/webhooks/delivery/${COMPANY_CODE}`
  const body = JSON.stringify(payload)

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }

  // Add signature if secret is provided
  if (webhookSecret) {
    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(body)
      .digest("hex")
    headers["X-Ozone-Signature"] = signature
    console.log(`🔐 Using signature: ${signature.slice(0, 20)}...`)
  } else {
    console.log("⚠️  No webhook secret - signature validation will be skipped")
  }

  console.log(`\n📤 Sending webhook to: ${endpoint}`)
  console.log(`📦 Payload:`, JSON.stringify(payload, null, 2))

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body,
    })

    const result = await response.json()

    console.log(`\n📥 Response Status: ${response.status}`)
    console.log(`📥 Response Body:`, JSON.stringify(result, null, 2))

    if (response.ok) {
      console.log("\n✅ Webhook processed successfully!")
    } else {
      console.log("\n❌ Webhook failed!")
    }
  } catch (error) {
    console.error("\n❌ Error:", error)
  }
}

async function main() {
  console.log("🚀 Delivery Webhook Test Script (Ozone Format)")
  console.log("===============================================\n")

  // Get tracking number from command line args or use placeholder
  const orderId = process.argv[2] || "TEST-TRACKING-001"
  const orderStatus = process.argv[3] || "IN_PROGRESS"
  const webhookSecret = process.env.OZONE_WEBHOOK_SECRET

  // Example payload using actual Ozone format
  const testPayload: OzoneTestPayload = {
    orderId: orderId, // Code de suivi
    orderStatus: orderStatus, // Code Du Statut actuel
    situation: "En cours de livraison", // Situation
    note: "Test webhook from script", // Commentaire
  }

  await testWebhook(testPayload, webhookSecret)

  console.log("\n===============================================")
  console.log("📝 Test Complete!")
  console.log("\nTo test with a real tracking number:")
  console.log(
    `  npx ts-node scripts/test-delivery-webhook.ts <orderId> <orderStatus>`
  )
  console.log("\nOzone webhook format:")
  console.log(
    '  { "orderId": "...", "orderStatus": "...", "situation": "...", "note": "..." }'
  )
  console.log("\nAvailable statuses (Ozone):")
  console.log("  NEW_PARCEL, WAITING_PICKUP, PICKED_UP, SENT, RECEIVED,")
  console.log("  IN_PROGRESS, DELIVERED, RETURNED, CANCELLED, REFUSED")
}

main().catch(console.error)
