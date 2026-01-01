/**
 * Legacy WhatsApp Message Functions
 *
 * These functions are maintained for backward compatibility with existing code.
 * They use the Meta Cloud API directly.
 *
 * For new code, use the provider abstraction instead:
 * ```typescript
 * import { getWhatsAppProvider } from "@/lib/whatsapp"
 * const provider = getWhatsAppProvider()
 * await provider.sendText({ to, text })
 * ```
 */

const DEFAULT_WHATSAPP_API_VERSION = process.env.WHATSAPP_API_VERSION ?? "v22.0"

interface WhatsAppCredentials {
  accessToken: string
  phoneNumberId: string
  apiVersion?: string
}

interface WhatsAppSendContext extends WhatsAppCredentials {
  to: string
}

export interface WhatsAppSendSuccess {
  ok: true
  messageId?: string
}

export interface WhatsAppSendFailure {
  ok: false
  error: string
}

export type WhatsAppSendResult = WhatsAppSendSuccess | WhatsAppSendFailure

interface SendWhatsAppTextInput extends WhatsAppSendContext {
  body: string
}

interface SendWhatsAppImageInput extends WhatsAppSendContext {
  imageUrl: string
  caption: string
}

export async function sendWhatsAppTextMessage(
  input: SendWhatsAppTextInput
): Promise<WhatsAppSendResult> {
  return sendWhatsAppRequest({
    accessToken: input.accessToken,
    phoneNumberId: input.phoneNumberId,
    apiVersion: input.apiVersion,
    payload: {
      messaging_product: "whatsapp",
      to: input.to,
      type: "text",
      text: { body: input.body },
    },
  })
}

export async function sendWhatsAppImageMessage(
  input: SendWhatsAppImageInput
): Promise<WhatsAppSendResult> {
  return sendWhatsAppRequest({
    accessToken: input.accessToken,
    phoneNumberId: input.phoneNumberId,
    apiVersion: input.apiVersion,
    payload: {
      messaging_product: "whatsapp",
      to: input.to,
      type: "image",
      image: {
        link: input.imageUrl,
        caption: input.caption,
      },
    },
  })
}

async function sendWhatsAppRequest({
  accessToken,
  phoneNumberId,
  apiVersion,
  payload,
}: {
  accessToken: string
  phoneNumberId: string
  apiVersion?: string
  payload: Record<string, unknown>
}): Promise<WhatsAppSendResult> {
  const resolvedVersion = (apiVersion ?? DEFAULT_WHATSAPP_API_VERSION).trim()

  try {
    const response = await fetch(
      `https://graph.facebook.com/${resolvedVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    )

    if (!response.ok) {
      const errorBody = await response.text()
      return {
        ok: false,
        error:
          errorBody ||
          `Graph API error (${response.status} ${response.statusText})`,
      }
    }

    // Extract message ID from response
    const data = await response.json().catch(() => ({}))
    const messages = (data as { messages?: Array<{ id: string }> }).messages
    const messageId = messages?.[0]?.id

    return { ok: true, messageId }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
