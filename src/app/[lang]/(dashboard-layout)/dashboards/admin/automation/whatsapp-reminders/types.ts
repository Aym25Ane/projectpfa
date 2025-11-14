import type { AdminDashboardDictionary } from "@/types"

export type WhatsappReminderDictionary =
  AdminDashboardDictionary["automation"]["whatsappReminders"]

export interface ReminderProductOption {
  id: number
  name: string
  code: string
  images: string[]
}

export interface VariantInventorySnapshot {
  variantAssignmentId: number
  variantName: string
  availableQuantity: number
}

export interface ProductInventorySnapshot {
  productId: number
  name: string
  code: string
  variants: VariantInventorySnapshot[]
  totalAvailable: number
  primaryImageUrl: string | null
}

export interface ReminderProductSelection {
  productId: number
  priority: number
  customNote: string | null
}

export interface SellerRecipient {
  id: string
  fullName: string
  phone: string | null
  secondaryPhone: string | null
  whatsappNumber: string | null
}

export interface PreviewMessage {
  id: string
  label: string
  content: string
  imageUrl: string | null
  isIntro?: boolean
}

export interface ReminderRunEntry {
  id: string
  scheduledFor: Date
  startedAt: Date | null
  finishedAt: Date | null
  status: string
  productCount: number | null
  errorMessage: string | null
}

export interface WhatsappReminderPageData {
  reminder: {
    id: string
    isEnabled: boolean
    provider: string
    senderPhoneNumberId: string
    sendTimeUtc: string
    timezone: string
    skipWeekends: boolean
    introText: string | null
    lastRunAt: Date | null
    nextRunAt: Date | null
    products: ReminderProductSelection[]
  } | null
  productOptions: ReminderProductOption[]
  selectedInventory: ProductInventorySnapshot[]
  runs: ReminderRunEntry[]
  sellerRecipients: SellerRecipient[]
}

export interface WhatsappReminderFormState {
  reminderId: string | null
  isEnabled: boolean
  provider: "META" | "TWILIO"
  senderPhoneNumberId: string
  sendTimeUtc: string
  timezone: string
  skipWeekends: boolean
  introText: string
}
