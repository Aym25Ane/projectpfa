export interface TicketStatusOption {
  value: string
  label: string
}

export const TICKET_STATUS_OPTIONS: readonly TicketStatusOption[] = [
  { value: "ALL", label: "All" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_USER", label: "Waiting for you" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
] as const
