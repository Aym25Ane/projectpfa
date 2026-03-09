import type { InternalDeliveryStatus } from "@prisma/client"

// ============ INTERNAL DELIVERY STATUS CONFIGURATION ============
// These are our platform's unified statuses displayed in the UI
// Based on Ozone delivery statuses - used for all delivery companies

export interface DeliveryStatusConfig {
  status: InternalDeliveryStatus
  name: string
  nameFr: string // French name
  color: string
  bgColor: string
  textColor: string
  icon: string
  isTerminal: boolean
  isSuccess: boolean
  isFailure: boolean
  sortOrder: number
}

export const DELIVERY_STATUS_CONFIG: Record<
  InternalDeliveryStatus,
  DeliveryStatusConfig
> = {
  // Payment & Invoice
  PAID: {
    status: "PAID",
    name: "Paid",
    nameFr: "Payé",
    color: "#9ccc65",
    bgColor: "bg-green-100",
    textColor: "text-green-800",
    icon: "CreditCard",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 1,
  },
  NOT_PAID: {
    status: "NOT_PAID",
    name: "Not Paid",
    nameFr: "Non Payé",
    color: "#25a0d7",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "CreditCard",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 2,
  },
  INVOICED: {
    status: "INVOICED",
    name: "Invoiced",
    nameFr: "Facturé",
    color: "#25a0d7",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "FileText",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 3,
  },
  REIMBURSED: {
    status: "REIMBURSED",
    name: "Reimbursed",
    nameFr: "Remboursé",
    color: "#a6b106",
    bgColor: "bg-lime-100",
    textColor: "text-lime-800",
    icon: "RefreshCw",
    isTerminal: true,
    isSuccess: false,
    isFailure: false,
    sortOrder: 4,
  },

  // Initial stages
  NEW_PARCEL: {
    status: "NEW_PARCEL",
    name: "New Parcel",
    nameFr: "Nouveau Colis",
    color: "#25a0d7",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "Package",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 10,
  },
  WAITING_PICKUP: {
    status: "WAITING_PICKUP",
    name: "Waiting Pickup",
    nameFr: "Attente De Ramassage",
    color: "#ffba57",
    bgColor: "bg-amber-100",
    textColor: "text-amber-800",
    icon: "Clock",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 11,
  },
  PRE_PICKED_UP: {
    status: "PRE_PICKED_UP",
    name: "Pre Picked Up",
    nameFr: "Pré ramassé",
    color: "#d7c7f5",
    bgColor: "bg-purple-100",
    textColor: "text-purple-800",
    icon: "PackageCheck",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 12,
  },
  PICKED_UP: {
    status: "PICKED_UP",
    name: "Picked Up",
    nameFr: "Ramassé",
    color: "#ffba57",
    bgColor: "bg-amber-100",
    textColor: "text-amber-800",
    icon: "Truck",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 13,
  },

  // In transit
  SENT: {
    status: "SENT",
    name: "Sent",
    nameFr: "Expédié",
    color: "#0000ff",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "Send",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 20,
  },
  SENT_TO_AGENCY: {
    status: "SENT_TO_AGENCY",
    name: "Sent to Agency",
    nameFr: "Envoyé à l'agence",
    color: "#0000ff",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "Building",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 21,
  },
  RECEIVED: {
    status: "RECEIVED",
    name: "Received",
    nameFr: "Reçu",
    color: "#9ccc65",
    bgColor: "bg-green-100",
    textColor: "text-green-800",
    icon: "PackageCheck",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 22,
  },
  RECEIVED_IN_AGENCY: {
    status: "RECEIVED_IN_AGENCY",
    name: "Received in Agency",
    nameFr: "Reçu En Agence De Livraison",
    color: "#25a0d7",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "Building2",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 23,
  },
  DISTRIBUTION: {
    status: "DISTRIBUTION",
    name: "Distribution",
    nameFr: "Mise en distribution",
    color: "#25a0d7",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "Route",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 24,
  },

  // Active delivery
  IN_PROGRESS: {
    status: "IN_PROGRESS",
    name: "In Progress",
    nameFr: "En cours",
    color: "#ffba57",
    bgColor: "bg-amber-100",
    textColor: "text-amber-800",
    icon: "Loader",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 30,
  },
  SCHEDULED: {
    status: "SCHEDULED",
    name: "Scheduled",
    nameFr: "Programmé",
    color: "#0c72b0",
    bgColor: "bg-sky-100",
    textColor: "text-sky-800",
    icon: "Calendar",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 31,
  },
  SCHEDULED_TODAY: {
    status: "SCHEDULED_TODAY",
    name: "Scheduled Today",
    nameFr: "reporté aujourd hui",
    color: "#ffe438",
    bgColor: "bg-yellow-100",
    textColor: "text-yellow-800",
    icon: "CalendarCheck",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 32,
  },
  OUT_OF_AREA: {
    status: "OUT_OF_AREA",
    name: "Out of Area",
    nameFr: "Hors-zone",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "MapPinOff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 33,
  },

  // Communication issues
  NO_ANSWER: {
    status: "NO_ANSWER",
    name: "No Answer + SMS",
    nameFr: "Pas de réponse + SMS",
    color: "#25a0d7",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "PhoneMissed",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 40,
  },
  NO_ANSWER_DAY_2: {
    status: "NO_ANSWER_DAY_2",
    name: "No Answer Day 2",
    nameFr: "Pas de réponse J+2",
    color: "#2530d0",
    bgColor: "bg-indigo-100",
    textColor: "text-indigo-800",
    icon: "PhoneMissed",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 41,
  },
  NO_ANSWER_DAY_3: {
    status: "NO_ANSWER_DAY_3",
    name: "No Answer Day 3",
    nameFr: "Pas de réponse J+3",
    color: "#7472ee",
    bgColor: "bg-violet-100",
    textColor: "text-violet-800",
    icon: "PhoneMissed",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 42,
  },
  UNREACHABLE: {
    status: "UNREACHABLE",
    name: "Unreachable",
    nameFr: "Injoignable",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "PhoneOff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 43,
  },
  VOICEMAIL: {
    status: "VOICEMAIL",
    name: "Voicemail",
    nameFr: "Boite Vocal",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "Voicemail",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 44,
  },
  PHONE_NUMBER_ERROR: {
    status: "PHONE_NUMBER_ERROR",
    name: "Phone Number Error",
    nameFr: "Erreur Numero",
    color: "#ff8080",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    icon: "PhoneOff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 45,
  },
  NO_ADDRESS: {
    status: "NO_ADDRESS",
    name: "No Address",
    nameFr: "sans adresse",
    color: "#ff0000",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    icon: "MapPinOff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 46,
  },

  // Customer follow-up (team tracking)
  NO_ANSWER_TEAM: {
    status: "NO_ANSWER_TEAM",
    name: "No Answer (Team)",
    nameFr: "Pas de reponse ( SUIVI )",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "Users",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 50,
  },
  UNREACHABLE_TEAM: {
    status: "UNREACHABLE_TEAM",
    name: "Unreachable (Team)",
    nameFr: "Injoignable ( SUIVI )",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "Users",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 51,
  },
  VOICEMAIL_TEAM: {
    status: "VOICEMAIL_TEAM",
    name: "Voicemail (Team)",
    nameFr: "Boite Vocal ( SUIVI )",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "Users",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 52,
  },
  CANCELLED_TEAM: {
    status: "CANCELLED_TEAM",
    name: "Cancelled (Team)",
    nameFr: "Annulé ( SUIVI )",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "Users",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 53,
  },
  POSTPONED_TEAM: {
    status: "POSTPONED_TEAM",
    name: "Postponed (Team)",
    nameFr: "Reporté ( SUIVI )",
    color: "#00bcd4",
    bgColor: "bg-cyan-100",
    textColor: "text-cyan-800",
    icon: "Users",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 54,
  },
  CUSTOMER_INTERESTED: {
    status: "CUSTOMER_INTERESTED",
    name: "Customer Interested",
    nameFr: "client intéressé",
    color: "#ff05d5",
    bgColor: "bg-pink-100",
    textColor: "text-pink-800",
    icon: "Heart",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 55,
  },

  // Delivery attempts with movement
  NO_ANSWER_WITH_MOVE: {
    status: "NO_ANSWER_WITH_MOVE",
    name: "No Answer + Move",
    nameFr: "pas réponse +déplacement",
    color: "#0091ff",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "MapPin",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 60,
  },
  NO_ANSWER_WITH_MOVE_DAY_2: {
    status: "NO_ANSWER_WITH_MOVE_DAY_2",
    name: "No Answer + Move Day 2",
    nameFr: "pas réponse + déplacement J+2",
    color: "#d98230",
    bgColor: "bg-orange-100",
    textColor: "text-orange-800",
    icon: "MapPin",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 61,
  },
  NO_ANSWER_WITH_MOVE_DAY_3: {
    status: "NO_ANSWER_WITH_MOVE_DAY_3",
    name: "No Answer + Move Day 3",
    nameFr: "pas réponse + déplacement J+3",
    color: "#ddbe69",
    bgColor: "bg-yellow-100",
    textColor: "text-yellow-800",
    icon: "MapPin",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 62,
  },

  // Postponed
  POSTPONED: {
    status: "POSTPONED",
    name: "Postponed",
    nameFr: "Reporté",
    color: "#448aff",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    icon: "CalendarX",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
    sortOrder: 70,
  },

  // Terminal states (Success)
  DELIVERED: {
    status: "DELIVERED",
    name: "Delivered",
    nameFr: "Livré",
    color: "#9ccc65",
    bgColor: "bg-green-100",
    textColor: "text-green-800",
    icon: "CheckCircle",
    isTerminal: true,
    isSuccess: true,
    isFailure: false,
    sortOrder: 80,
  },

  // Terminal states (Failure)
  RETURNED: {
    status: "RETURNED",
    name: "Returned",
    nameFr: "Retourné",
    color: "#eb1a00",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    icon: "RotateCcw",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
    sortOrder: 90,
  },
  CANCELLED: {
    status: "CANCELLED",
    name: "Cancelled",
    nameFr: "Annulé",
    color: "#eb1a00",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    icon: "XCircle",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
    sortOrder: 91,
  },
  REFUSED: {
    status: "REFUSED",
    name: "Refused",
    nameFr: "Refusé",
    color: "#EB1A00",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    icon: "UserX",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
    sortOrder: 92,
  },
  DAMAGED: {
    status: "DAMAGED",
    name: "Damaged",
    nameFr: "Endommagé",
    color: "#ec3609",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    icon: "PackageX",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
    sortOrder: 93,
  },
  BAM_SEIZED: {
    status: "BAM_SEIZED",
    name: "BAM Seized",
    nameFr: "Saisi par Barid Al-Maghrib",
    color: "#8e0101",
    bgColor: "bg-red-200",
    textColor: "text-red-900",
    icon: "ShieldAlert",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
    sortOrder: 94,
  },
}

// Helper function to get status config
export function getDeliveryStatusConfig(
  status: InternalDeliveryStatus
): DeliveryStatusConfig {
  return DELIVERY_STATUS_CONFIG[status]
}

// Get all terminal statuses
export function getTerminalStatuses(): InternalDeliveryStatus[] {
  return Object.values(DELIVERY_STATUS_CONFIG)
    .filter((config) => config.isTerminal)
    .map((config) => config.status)
}

// Get all success statuses
export function getSuccessStatuses(): InternalDeliveryStatus[] {
  return Object.values(DELIVERY_STATUS_CONFIG)
    .filter((config) => config.isSuccess)
    .map((config) => config.status)
}

// Get all failure statuses
export function getFailureStatuses(): InternalDeliveryStatus[] {
  return Object.values(DELIVERY_STATUS_CONFIG)
    .filter((config) => config.isFailure)
    .map((config) => config.status)
}

// Get statuses sorted by sortOrder
export function getSortedStatuses(): DeliveryStatusConfig[] {
  return Object.values(DELIVERY_STATUS_CONFIG).sort(
    (a, b) => a.sortOrder - b.sortOrder
  )
}

// Status groups for filtering in UI
export const DELIVERY_STATUS_GROUPS = {
  PAYMENT: [
    "PAID",
    "NOT_PAID",
    "INVOICED",
    "REIMBURSED",
  ] as InternalDeliveryStatus[],
  INITIAL: [
    "NEW_PARCEL",
    "WAITING_PICKUP",
    "PRE_PICKED_UP",
    "PICKED_UP",
  ] as InternalDeliveryStatus[],
  IN_TRANSIT: [
    "SENT",
    "SENT_TO_AGENCY",
    "RECEIVED",
    "RECEIVED_IN_AGENCY",
    "DISTRIBUTION",
  ] as InternalDeliveryStatus[],
  ACTIVE_DELIVERY: [
    "IN_PROGRESS",
    "SCHEDULED",
    "SCHEDULED_TODAY",
    "OUT_OF_AREA",
  ] as InternalDeliveryStatus[],
  COMMUNICATION_ISSUES: [
    "NO_ANSWER",
    "NO_ANSWER_DAY_2",
    "NO_ANSWER_DAY_3",
    "UNREACHABLE",
    "VOICEMAIL",
    "PHONE_NUMBER_ERROR",
    "NO_ADDRESS",
  ] as InternalDeliveryStatus[],
  TEAM_FOLLOW_UP: [
    "NO_ANSWER_TEAM",
    "UNREACHABLE_TEAM",
    "VOICEMAIL_TEAM",
    "CANCELLED_TEAM",
    "POSTPONED_TEAM",
    "CUSTOMER_INTERESTED",
  ] as InternalDeliveryStatus[],
  DELIVERY_ATTEMPTS: [
    "NO_ANSWER_WITH_MOVE",
    "NO_ANSWER_WITH_MOVE_DAY_2",
    "NO_ANSWER_WITH_MOVE_DAY_3",
    "POSTPONED",
  ] as InternalDeliveryStatus[],
  SUCCESS: ["DELIVERED"] as InternalDeliveryStatus[],
  FAILURE: [
    "RETURNED",
    "CANCELLED",
    "REFUSED",
    "DAMAGED",
    "BAM_SEIZED",
  ] as InternalDeliveryStatus[],
}

// ============ STATUS NORMALIZATION HELPERS ============

/**
 * Normalize a French status string by removing diacritics (accents)
 * and converting to lowercase. Used for fallback matching when
 * delivery companies return inconsistent accent usage.
 *
 * e.g. "Expédiée" → "expediee", "Expediée" → "expediee"
 */
export function normalizeStatusCode(status: string): string {
  return status
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

/**
 * Aggressively normalize a French status string by:
 * 1. Stripping accents
 * 2. Lowercasing
 * 3. Collapsing doubled consonants (ss→s, ll→l, tt→t, etc.)
 *
 * This handles typos like "Ramasée" (one s) vs "Ramassée" (two s's).
 * e.g. "Ramassée" → "ramasee", "Ramasée" → "ramasee"
 */
export function fuzzyNormalizeStatus(status: string): string {
  return normalizeStatusCode(status).replace(/([bcdfghjklmnpqrstvwxyz])\1+/g, "$1")
}

// Build normalized lookup maps for GLOG status matching (lazy-initialized)
const _glogNormalizedMap = new Map<string, InternalDeliveryStatus>()
const _glogFuzzyMap = new Map<string, InternalDeliveryStatus>()

/**
 * Resolve a G-LOG status to an internal status.
 * Uses a 3-tier matching strategy:
 * 1. Exact match against GLOG_STATUS_MAPPING
 * 2. Accent-insensitive match (strips diacritics)
 * 3. Fuzzy match (also collapses doubled consonants for typo tolerance)
 *
 * Returns null if no mapping is found.
 */
export function resolveGlogStatus(
  externalStatus: string
): InternalDeliveryStatus | null {
  // 1. Exact match
  if (externalStatus in GLOG_STATUS_MAPPING) {
    return GLOG_STATUS_MAPPING[externalStatus]!
  }

  // 2. Build normalized maps lazily
  if (_glogNormalizedMap.size === 0) {
    for (const [key, value] of Object.entries(GLOG_STATUS_MAPPING)) {
      _glogNormalizedMap.set(normalizeStatusCode(key), value)
      _glogFuzzyMap.set(fuzzyNormalizeStatus(key), value)
    }
  }

  // 3. Accent-insensitive match
  const normalized = normalizeStatusCode(externalStatus)
  const accentMatch = _glogNormalizedMap.get(normalized)
  if (accentMatch) return accentMatch

  // 4. Fuzzy match (collapses doubled consonants)
  const fuzzy = fuzzyNormalizeStatus(externalStatus)
  return _glogFuzzyMap.get(fuzzy) ?? null
}

// Ozone status code mapping (for seeding and webhook handling)
// This maps Ozone's status codes to our internal statuses
export const OZONE_STATUS_MAPPING: Record<string, InternalDeliveryStatus> = {
  PAID: "PAID",
  INVOICED: "INVOICED",
  NEW_PARCEL: "NEW_PARCEL",
  WAITING_PICKUP: "WAITING_PICKUP",
  PICKED_UP: "PICKED_UP",
  SENT: "SENT",
  RECEIVED: "RECEIVED",
  DISTRIBUTION: "DISTRIBUTION",
  IN_PROGRESS: "IN_PROGRESS",
  RETURNED: "RETURNED",
  DELIVERED: "DELIVERED",
  POSTPONED: "POSTPONED",
  NOANSWER: "NO_ANSWER",
  UNREACHABLE: "UNREACHABLE",
  OUT_OF_AREA: "OUT_OF_AREA",
  CANCELED: "CANCELLED",
  REFUSE: "REFUSED",
  EN: "PHONE_NUMBER_ERROR",
  INT: "CUSTOMER_INTERESTED",
  PROGRAMED: "SCHEDULED",
  VOICEMAIL: "VOICEMAIL",
  NOANSWER_TEAM: "NO_ANSWER_TEAM",
  UNREACHABLE_TEAM: "UNREACHABLE_TEAM",
  VOICEMAIL_TEAM: "VOICEMAIL_TEAM",
  CANCELED_TEAM: "CANCELLED_TEAM",
  POSTPONED_TEAM: "POSTPONED_TEAM",
  NOT_PAID: "NOT_PAID",
  RPO: "SCHEDULED_TODAY",
  SANS_ADRE: "NO_ADDRESS",
  DEPLA: "NO_ANSWER_WITH_MOVE",
  REMBOURSED: "REIMBURSED",
  SENT_TO_AGENCY: "SENT_TO_AGENCY",
  RECEIVED_IN_AGENCY: "RECEIVED_IN_AGENCY",
  NOANSWER_DAY_2: "NO_ANSWER_DAY_2",
  NOANSWER_DAY_3: "NO_ANSWER_DAY_3",
  DEPLA_DAY_2: "NO_ANSWER_WITH_MOVE_DAY_2",
  DEPLA_DAY_3: "NO_ANSWER_WITH_MOVE_DAY_3",
  BAM_SEIZED: "BAM_SEIZED",
  PRE_PICKED_UP: "PRE_PICKED_UP",
  DAMAGED: "DAMAGED",
}

// Ozone status details for seeding DeliveryCompanyStatus
export const OZONE_STATUSES = [
  {
    code: "PAID",
    name: "Paid",
    nameFr: "Payé",
    color: "#9ccc65",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "INVOICED",
    name: "Invoiced",
    nameFr: "Facturé",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "NEW_PARCEL",
    name: "New Parcel",
    nameFr: "Nouveau Colis",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "WAITING_PICKUP",
    name: "Waiting Pickup",
    nameFr: "Attente De Ramassage",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "PICKED_UP",
    name: "Picked Up",
    nameFr: "Ramassé",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "SENT",
    name: "Sent",
    nameFr: "Expédié",
    color: "#0000ff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "RECEIVED",
    name: "Received",
    nameFr: "Reçu",
    color: "#9ccc65",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "DISTRIBUTION",
    name: "Distribution",
    nameFr: "Mise en distribution",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "IN_PROGRESS",
    name: "In Progress",
    nameFr: "En cours",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "RETURNED",
    name: "Returned",
    nameFr: "Retourné",
    color: "#eb1a00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "DELIVERED",
    name: "Delivered",
    nameFr: "Livré",
    color: "#9ccc65",
    isTerminal: true,
    isSuccess: true,
    isFailure: false,
  },
  {
    code: "POSTPONED",
    name: "Postponed",
    nameFr: "Reporté",
    color: "#448aff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "NOANSWER",
    name: "No Answer + SMS",
    nameFr: "Pas de réponse + SMS",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "UNREACHABLE",
    name: "Unreachable",
    nameFr: "Injoignable",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "OUT_OF_AREA",
    name: "Out of Area",
    nameFr: "Hors-zone",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "CANCELED",
    name: "Cancelled",
    nameFr: "Annulé",
    color: "#eb1a00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "REFUSE",
    name: "Refused",
    nameFr: "Refusé",
    color: "#EB1A00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "EN",
    name: "Phone Number Error",
    nameFr: "Erreur Numero",
    color: "#ff8080",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "INT",
    name: "Customer Interested",
    nameFr: "client intéressé",
    color: "#ff05d5",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "PROGRAMED",
    name: "Scheduled",
    nameFr: "Programmé",
    color: "#0c72b0",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "VOICEMAIL",
    name: "Voicemail",
    nameFr: "Boite Vocal",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "NOANSWER_TEAM",
    name: "No Answer (Team)",
    nameFr: "Pas de reponse ( SUIVI )",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "UNREACHABLE_TEAM",
    name: "Unreachable (Team)",
    nameFr: "Injoignable ( SUIVI )",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "VOICEMAIL_TEAM",
    name: "Voicemail (Team)",
    nameFr: "Boite Vocal ( SUIVI )",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "CANCELED_TEAM",
    name: "Cancelled (Team)",
    nameFr: "Annulé ( SUIVI )",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "POSTPONED_TEAM",
    name: "Postponed (Team)",
    nameFr: "Reporté ( SUIVI )",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "NOT_PAID",
    name: "Not Paid",
    nameFr: "Non Payé",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "RPO",
    name: "Scheduled Today",
    nameFr: "reporté aujourd hui",
    color: "#ffe438",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "SANS_ADRE",
    name: "No Address",
    nameFr: "sans adresse",
    color: "#ff0000",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "DEPLA",
    name: "No Answer + Move",
    nameFr: "pas réponse +déplacement",
    color: "#0091ff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "REMBOURSED",
    name: "Reimbursed",
    nameFr: "Remboursé",
    color: "#a6b106",
    isTerminal: true,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "SENT_TO_AGENCY",
    name: "Sent to Agency",
    nameFr: "Envoyé à l'agence",
    color: "#0000ff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "RECEIVED_IN_AGENCY",
    name: "Received in Agency",
    nameFr: "Reçu En Agence De Livraison",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "NOANSWER_DAY_2",
    name: "No Answer Day 2",
    nameFr: "Pas de réponse J+2",
    color: "#2530d0",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "NOANSWER_DAY_3",
    name: "No Answer Day 3",
    nameFr: "Pas de réponse J+3",
    color: "#7472ee",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "DEPLA_DAY_2",
    name: "No Answer + Move Day 2",
    nameFr: "pas réponse + déplacement J+2",
    color: "#d98230",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "DEPLA_DAY_3",
    name: "No Answer + Move Day 3",
    nameFr: "pas réponse + déplacement J+3",
    color: "#ddbe69",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "BAM_SEIZED",
    name: "BAM Seized",
    nameFr: "Saisi par Barid Al-Maghrib",
    color: "#8e0101",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "PRE_PICKED_UP",
    name: "Pre Picked Up",
    nameFr: "Pré ramassé",
    color: "#d7c7f5",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "DAMAGED",
    name: "Damaged",
    nameFr: "Endommagé",
    color: "#ec3609",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
]

// ============ G-LOG STATUS MAPPING ============
// G-LOG uses French status names. This maps their status titles to our internal statuses.
// G-LOG sends these statuses via webhook in the "status" field.
// Statuses confirmed from G-LOG API (/statuses endpoint) are marked with their API ID.
// Additional statuses are included for robustness (case variations, potential future statuses).
export const GLOG_STATUS_MAPPING: Record<string, InternalDeliveryStatus> = {
  // === Confirmed from G-LOG API (17 statuses) ===
  "Pas de Réponse": "NO_ANSWER", // API ID: 4
  "Hors Zone": "OUT_OF_AREA", // API ID: 5
  Reportée: "POSTPONED", // API ID: 6
  Livrée: "DELIVERED", // API ID: 7
  Refusée: "REFUSED", // API ID: 8
  "En Livraison": "IN_PROGRESS", // API ID: 10
  Programmée: "SCHEDULED", // API ID: 12
  Retour: "RETURNED", // API ID: 14
  "Pas de Réponse 2": "NO_ANSWER", // API ID: 16
  "Pas de Réponse 3": "NO_ANSWER", // API ID: 17
  Annulée: "CANCELLED", // API ID: 19
  Injoignable: "UNREACHABLE", // API ID: 21
  "Demande de Suivi": "IN_PROGRESS", // API ID: 27 - Follow-up request
  "Numéro Erroné": "UNREACHABLE", // API ID: 28 - Wrong number
  "Pas intéressé": "REFUSED", // API ID: 29 - Not interested
  "En Voyage": "NO_ANSWER", // API ID: 30 - Traveling
  "Boite Vocale": "NO_ANSWER", // API ID: 31 - Voicemail

  // === Unlisted statuses (returned by API but not in /list-status) ===
  "En Attendant": "WAITING_PICKUP", // Waiting — parcel pending pickup

  // === Case variations & aliases (for webhook robustness) ===
  LIVRÉ: "DELIVERED",
  "Pas de réponse": "NO_ANSWER", // lowercase variation
  "Hors zone": "OUT_OF_AREA", // lowercase variation
  "En cours de livraison": "IN_PROGRESS", // alternative name
  Retournée: "RETURNED", // feminine variation of Retour
  "En retour": "RETURNED", // alternative return status
  Expediée: "SENT", // accent variation (missing accent on first e)
  Ramasée: "PICKED_UP", // G-LOG typo: single 's' instead of double 'ss'
  Ramasee: "PICKED_UP", // no accent + single 's'
  "Reportee": "POSTPONED", // no accent variation
  "Reporté": "POSTPONED", // masculine variation
  "Livree": "DELIVERED", // no accent variation
  "Refusee": "REFUSED", // no accent variation
  "Annulee": "CANCELLED", // no accent variation
  "Programmee": "SCHEDULED", // no accent variation
  "Ramassee": "PICKED_UP", // no accent variation
  "Remboursee": "REIMBURSED", // no accent variation
  "Endommagee": "DAMAGED", // no accent variation
  "Retournee": "RETURNED", // no accent variation

  // === Potential lifecycle statuses (not in API statuses list but may appear) ===
  Nouvelle: "NEW_PARCEL",
  "En attente de ramassage": "WAITING_PICKUP",
  Ramassée: "PICKED_UP",
  Expédiée: "SENT",
  Reçue: "RECEIVED",
  "Mise en distribution": "DISTRIBUTION",
  "Tentative échouée": "NO_ANSWER",
  Payée: "PAID",
  "Non payée": "NOT_PAID",
  Facturée: "INVOICED",
  Remboursée: "REIMBURSED",
  Endommagée: "DAMAGED",
}

// G-LOG status details for seeding DeliveryCompanyStatus
// Includes all 17 confirmed API statuses + additional lifecycle statuses
export const GLOG_STATUSES = [
  // === Confirmed from G-LOG API (17 statuses) ===
  {
    code: "Pas de Réponse",
    name: "No Answer",
    nameFr: "Pas de Réponse",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Hors Zone",
    name: "Out of Area",
    nameFr: "Hors Zone",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Reportée",
    name: "Postponed",
    nameFr: "Reportée",
    color: "#448aff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Livrée",
    name: "Delivered",
    nameFr: "Livrée",
    color: "#9ccc65",
    isTerminal: true,
    isSuccess: true,
    isFailure: false,
  },
  {
    code: "Refusée",
    name: "Refused",
    nameFr: "Refusée",
    color: "#EB1A00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "En Livraison",
    name: "In Delivery",
    nameFr: "En Livraison",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Programmée",
    name: "Scheduled",
    nameFr: "Programmée",
    color: "#0c72b0",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Retour",
    name: "Returned",
    nameFr: "Retour",
    color: "#eb1a00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "Pas de Réponse 2",
    name: "No Answer (2nd attempt)",
    nameFr: "Pas de Réponse 2",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Pas de Réponse 3",
    name: "No Answer (3rd attempt)",
    nameFr: "Pas de Réponse 3",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Annulée",
    name: "Cancelled",
    nameFr: "Annulée",
    color: "#eb1a00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "Injoignable",
    name: "Unreachable",
    nameFr: "Injoignable",
    color: "#00bcd4",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Demande de Suivi",
    name: "Follow-up Request",
    nameFr: "Demande de Suivi",
    color: "#448aff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Numéro Erroné",
    name: "Wrong Number",
    nameFr: "Numéro Erroné",
    color: "#ff8080",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Pas intéressé",
    name: "Not Interested",
    nameFr: "Pas intéressé",
    color: "#ff8080",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "En Voyage",
    name: "Traveling",
    nameFr: "En Voyage",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Boite Vocale",
    name: "Voicemail",
    nameFr: "Boite Vocale",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },

  // === Unlisted statuses (returned by API but not in /list-status) ===
  {
    code: "En Attendant",
    name: "Waiting",
    nameFr: "En Attendant",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },

  // === Additional lifecycle statuses (not confirmed from API but may appear via webhook) ===
  {
    code: "Nouvelle",
    name: "New Order",
    nameFr: "Nouvelle",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "En attente de ramassage",
    name: "Waiting Pickup",
    nameFr: "En attente de ramassage",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Ramassée",
    name: "Picked Up",
    nameFr: "Ramassée",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Expédiée",
    name: "Shipped",
    nameFr: "Expédiée",
    color: "#0000ff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Reçue",
    name: "Received",
    nameFr: "Reçue",
    color: "#9ccc65",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Mise en distribution",
    name: "Distribution",
    nameFr: "Mise en distribution",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Tentative échouée",
    name: "Failed Attempt",
    nameFr: "Tentative échouée",
    color: "#ff8080",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "En retour",
    name: "Being Returned",
    nameFr: "En retour",
    color: "#eb1a00",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Retournée",
    name: "Returned (alt)",
    nameFr: "Retournée",
    color: "#eb1a00",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "Payée",
    name: "Paid",
    nameFr: "Payée",
    color: "#9ccc65",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Non payée",
    name: "Not Paid",
    nameFr: "Non payée",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Facturée",
    name: "Invoiced",
    nameFr: "Facturée",
    color: "#25a0d7",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Remboursée",
    name: "Reimbursed",
    nameFr: "Remboursée",
    color: "#a6b106",
    isTerminal: true,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Endommagée",
    name: "Damaged",
    nameFr: "Endommagée",
    color: "#ec3609",
    isTerminal: true,
    isSuccess: false,
    isFailure: true,
  },
  {
    code: "LIVRÉ",
    name: "Delivered (alt)",
    nameFr: "Livré",
    color: "#9ccc65",
    isTerminal: true,
    isSuccess: true,
    isFailure: false,
  },
  // === Accent & spelling variations (G-LOG API may return inconsistent accents/spelling) ===
  {
    code: "Expediée",
    name: "Shipped (accent variant)",
    nameFr: "Expediée",
    color: "#0000ff",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
  {
    code: "Ramasée",
    name: "Picked Up (typo variant)",
    nameFr: "Ramasée",
    color: "#ffba57",
    isTerminal: false,
    isSuccess: false,
    isFailure: false,
  },
]
