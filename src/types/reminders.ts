export type ReminderTriggerSource = "manual" | "scheduled" | "api"

export interface ReminderPreviewProductPayload {
  content: string
  imageUrl?: string | null
}

export interface ReminderPreviewPayload {
  intro?: string | null
  products: ReminderPreviewProductPayload[]
  productCount: number
}

export interface ReminderTargetingOptions {
  recipientIds?: string[]
}
