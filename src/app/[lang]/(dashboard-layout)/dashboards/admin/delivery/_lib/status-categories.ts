import type { InternalDeliveryStatus } from "@prisma/client"

/**
 * Status categories for delivery list pages
 *
 * Based on the InternalDeliveryStatus enum, we group statuses into categories:
 * 1. NEW_PARCELS - Freshly created parcels (just created)
 * 2. WAITING_PICKUP - Waiting for pickup or pre-picked up
 * 3. IN_PROGRESS - Parcels in transit, being delivered, or with communication issues
 * 4. DELIVERED - Successfully delivered parcels
 * 5. RETURNS - Failed deliveries, cancelled, refused, returned
 */

// Category 1: New Parcels - Just created
export const NEW_PARCEL_STATUSES: InternalDeliveryStatus[] = ["NEW_PARCEL"]

// Category 2: Waiting Pick Up - Waiting for pickup
export const WAITING_PICKUP_STATUSES: InternalDeliveryStatus[] = [
  "WAITING_PICKUP",
  "PRE_PICKED_UP",
]

// Category 2: In Progress - Picked up, in transit, delivery attempts, communication issues
export const IN_PROGRESS_STATUSES: InternalDeliveryStatus[] = [
  // Picked up and in transit
  "PICKED_UP",
  "SENT",
  "SENT_TO_AGENCY",
  "RECEIVED",
  "RECEIVED_IN_AGENCY",
  "DISTRIBUTION",

  // Active delivery
  "IN_PROGRESS",
  "SCHEDULED",
  "SCHEDULED_TODAY",
  "OUT_OF_AREA",

  // Communication issues (still trying)
  "NO_ANSWER",
  "NO_ANSWER_DAY_2",
  "NO_ANSWER_DAY_3",
  "UNREACHABLE",
  "VOICEMAIL",
  "PHONE_NUMBER_ERROR",
  "NO_ADDRESS",

  // Team follow-up (still active)
  "NO_ANSWER_TEAM",
  "UNREACHABLE_TEAM",
  "VOICEMAIL_TEAM",
  "POSTPONED_TEAM",
  "CUSTOMER_INTERESTED",

  // Movement attempts
  "NO_ANSWER_WITH_MOVE",
  "NO_ANSWER_WITH_MOVE_DAY_2",
  "NO_ANSWER_WITH_MOVE_DAY_3",

  // Postponed (will retry)
  "POSTPONED",
]

// Category 3: Delivered - Successfully completed deliveries
export const DELIVERED_STATUSES: InternalDeliveryStatus[] = [
  "DELIVERED",
  // Payment related (successful delivery)
  "PAID",
  "INVOICED",
]

// Category 4: Returns/Failures - Terminal failure states
export const RETURN_STATUSES: InternalDeliveryStatus[] = [
  "RETURNED",
  "CANCELLED",
  "CANCELLED_TEAM",
  "REFUSED",
  "DAMAGED",
  "BAM_SEIZED",
  // Payment issues after return
  "NOT_PAID",
  "REIMBURSED",
]

// Type for category keys
export type DeliveryCategory =
  | "new-parcels"
  | "waiting-pickup"
  | "in-progress"
  | "delivered"
  | "returns"

// Category configuration
export const DELIVERY_CATEGORIES: Record<
  DeliveryCategory,
  {
    title: string
    description: string
    statuses: InternalDeliveryStatus[]
    icon: string // Lucide icon name
    color: string // Tailwind color class
  }
> = {
  "new-parcels": {
    title: "New Parcels",
    description: "Freshly created parcels",
    statuses: NEW_PARCEL_STATUSES,
    icon: "Package",
    color: "blue",
  },
  "waiting-pickup": {
    title: "Waiting Pick Up",
    description: "Parcels waiting to be picked up",
    statuses: WAITING_PICKUP_STATUSES,
    icon: "PackageSearch",
    color: "purple",
  },
  "in-progress": {
    title: "In Progress",
    description: "Parcels in transit and delivery attempts",
    statuses: IN_PROGRESS_STATUSES,
    icon: "Truck",
    color: "amber",
  },
  delivered: {
    title: "Delivered",
    description: "Successfully delivered parcels",
    statuses: DELIVERED_STATUSES,
    icon: "CheckCircle",
    color: "green",
  },
  returns: {
    title: "Returns & Failures",
    description: "Returned, cancelled, or failed deliveries",
    statuses: RETURN_STATUSES,
    icon: "RotateCcw",
    color: "red",
  },
}

// Helper to get category from status
export function getCategoryFromStatus(
  status: InternalDeliveryStatus
): DeliveryCategory | null {
  if (NEW_PARCEL_STATUSES.includes(status)) return "new-parcels"
  if (IN_PROGRESS_STATUSES.includes(status)) return "in-progress"
  if (DELIVERED_STATUSES.includes(status)) return "delivered"
  if (RETURN_STATUSES.includes(status)) return "returns"
  return null
}

// Status display info for badges
export const STATUS_DISPLAY: Record<
  InternalDeliveryStatus,
  { label: string; color: string }
> = {
  // Payment & Invoice
  PAID: { label: "Paid", color: "green" },
  NOT_PAID: { label: "Not Paid", color: "red" },
  INVOICED: { label: "Invoiced", color: "blue" },
  REIMBURSED: { label: "Reimbursed", color: "purple" },

  // Initial stages
  NEW_PARCEL: { label: "New Parcel", color: "slate" },
  WAITING_PICKUP: { label: "Waiting Pickup", color: "blue" },
  PRE_PICKED_UP: { label: "Pre-Picked Up", color: "sky" },
  PICKED_UP: { label: "Picked Up", color: "indigo" },

  // In transit
  SENT: { label: "Sent", color: "violet" },
  SENT_TO_AGENCY: { label: "Sent to Agency", color: "purple" },
  RECEIVED: { label: "Received", color: "fuchsia" },
  RECEIVED_IN_AGENCY: { label: "Received in Agency", color: "pink" },
  DISTRIBUTION: { label: "Distribution", color: "rose" },

  // Active delivery
  IN_PROGRESS: { label: "In Progress", color: "amber" },
  SCHEDULED: { label: "Scheduled", color: "yellow" },
  SCHEDULED_TODAY: { label: "Scheduled Today", color: "lime" },
  OUT_OF_AREA: { label: "Out of Area", color: "orange" },

  // Communication issues
  NO_ANSWER: { label: "No Answer", color: "orange" },
  NO_ANSWER_DAY_2: { label: "No Answer (Day 2)", color: "orange" },
  NO_ANSWER_DAY_3: { label: "No Answer (Day 3)", color: "red" },
  UNREACHABLE: { label: "Unreachable", color: "red" },
  VOICEMAIL: { label: "Voicemail", color: "amber" },
  PHONE_NUMBER_ERROR: { label: "Phone Error", color: "red" },
  NO_ADDRESS: { label: "No Address", color: "red" },

  // Team follow-up
  NO_ANSWER_TEAM: { label: "No Answer (Team)", color: "orange" },
  UNREACHABLE_TEAM: { label: "Unreachable (Team)", color: "red" },
  VOICEMAIL_TEAM: { label: "Voicemail (Team)", color: "amber" },
  CANCELLED_TEAM: { label: "Cancelled (Team)", color: "red" },
  POSTPONED_TEAM: { label: "Postponed (Team)", color: "yellow" },
  CUSTOMER_INTERESTED: { label: "Interested", color: "green" },

  // Movement attempts
  NO_ANSWER_WITH_MOVE: { label: "No Answer + Move", color: "orange" },
  NO_ANSWER_WITH_MOVE_DAY_2: {
    label: "No Answer + Move (Day 2)",
    color: "orange",
  },
  NO_ANSWER_WITH_MOVE_DAY_3: {
    label: "No Answer + Move (Day 3)",
    color: "red",
  },

  // Postponed
  POSTPONED: { label: "Postponed", color: "yellow" },

  // Terminal Success
  DELIVERED: { label: "Delivered", color: "green" },

  // Terminal Failure
  RETURNED: { label: "Returned", color: "red" },
  CANCELLED: { label: "Cancelled", color: "slate" },
  REFUSED: { label: "Refused", color: "red" },
  DAMAGED: { label: "Damaged", color: "red" },
  BAM_SEIZED: { label: "Seized (BAM)", color: "red" },
}
