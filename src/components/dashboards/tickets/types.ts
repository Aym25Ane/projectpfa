import type { SupportTicket, TicketMessage, User } from "@prisma/client"

// Extended types with relations
export type TicketWithRelations = SupportTicket & {
  user: Pick<User, "id" | "firstName" | "lastName" | "email">
  assignedTo: Pick<User, "id" | "firstName" | "lastName" | "email"> | null
  messages: (TicketMessage & {
    author: Pick<User, "id" | "firstName" | "lastName" | "email">
  })[]
  _count: {
    messages: number
  }
}

export type TicketRow = TicketWithRelations

export type TicketDetail = TicketWithRelations

// Input/Output types
export interface TicketSearchParams {
  page: number
  per_page: number
  search?: string
  status?: string | string[]
  priority?: string | string[]
  category?: string | string[]
  assignedTo?: string | string[]
  createdAt?: string[]
  sort?: string[]
}

// Component prop types
export interface TicketCardProps {
  ticket: TicketWithRelations
  onViewDetails: (id: string) => void
}

export interface TicketTableProps {
  promises: Promise<
    [
      Awaited<ReturnType<any>>, // tickets data
      Record<string, number>, // status counts
      Record<string, number>, // priority counts
      Array<{ id: string; name: string; email: string }>, // assignable users
    ]
  >
  isAdminContext?: boolean
}

// Form data types
export interface CreateTicketData {
  title: string
  description: string
  category: string
  priority: string
}

export interface CreateMessageData {
  content: string
  isInternal?: boolean
}

// Filter types
export interface TicketFilters {
  search?: string
  status?: string[]
  priority?: string[]
  category?: string[]
  assignedTo?: string[]
  dateRange?: [Date?, Date?]
}

// Statistics types
export interface TicketStats {
  total: number
  open: number
  inProgress: number
  waitingForUser: number
  resolved: number
  closed: number
  byPriority: Record<string, number>
  byCategory: Record<string, number>
}

// Context types
export interface TicketContextType {
  currentUserId?: string
  userRole?: "ADMIN" | "SELLER" | "WAREHOUSE"
  canAssignTickets?: boolean
  canViewAllTickets?: boolean
  canAddInternalNotes?: boolean
}
