"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ShieldCheck } from "lucide-react"

import type { TicketDetail } from "../types"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { assignTicket, updateTicket } from "../_lib/actions"
import {
  TicketCategoryBadge,
  TicketPriorityBadge,
  TicketStatusBadge,
} from "./ticket-badges"
import { CloseTicketButton } from "./ticket-close-button"

const STATUS_OPTIONS = [
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "WAITING_FOR_USER", label: "Waiting for user" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
] as const

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
] as const

interface TicketAdminSidebarProps {
  ticket: TicketDetail
  assignableUsers: Array<{ id: string; name: string; email: string }>
  caseNumber: string
}

export function TicketAdminSidebar({
  ticket,
  assignableUsers,
  caseNumber,
}: TicketAdminSidebarProps) {
  const router = useRouter()
  const [status, setStatus] = React.useState(ticket.status)
  const [priority, setPriority] = React.useState(ticket.priority)
  const [assignee, setAssignee] = React.useState(
    ticket.assignedTo?.id ?? "unassigned"
  )
  const [isUpdatingStatus, startUpdateStatusTransition] = React.useTransition()
  const [isUpdatingPriority, startUpdatePriorityTransition] =
    React.useTransition()
  const [isUpdatingAssignment, startUpdateAssignTransition] =
    React.useTransition()

  React.useEffect(() => {
    setStatus(ticket.status)
    setPriority(ticket.priority)
    setAssignee(ticket.assignedTo?.id ?? "unassigned")
  }, [ticket])

  const createdAt = React.useMemo(
    () => new Date(ticket.createdAt),
    [ticket.createdAt]
  )
  const updatedAt = React.useMemo(
    () => new Date(ticket.updatedAt),
    [ticket.updatedAt]
  )
  const closedAt = React.useMemo(
    () => (ticket.closedAt ? new Date(ticket.closedAt) : null),
    [ticket.closedAt]
  )

  return (
    <div className="space-y-6">
      <Card className="border border-border/60 shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4 text-primary" />
            Ticket controls
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Update status, priority, or assignment in real time.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/80">
              Status
            </Label>
            <Select
              value={status}
              onValueChange={(value) => {
                const previous = status
                setStatus(value as TicketDetail["status"])
                startUpdateStatusTransition(async () => {
                  const result = await updateTicket({
                    id: ticket.id,
                    status: value as TicketDetail["status"],
                  })

                  if (!result.success) {
                    toast.error(result.error ?? "Failed to update status")
                    setStatus(previous)
                    return
                  }

                  toast.success("Status updated")
                  router.refresh()
                })
              }}
              disabled={isUpdatingStatus}
            >
              <SelectTrigger className="rounded-2xl border-border/60 bg-background/80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="pt-1">
              <TicketStatusBadge status={status} />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/80">
              Priority
            </Label>
            <Select
              value={priority}
              onValueChange={(value) => {
                const previous = priority
                setPriority(value as TicketDetail["priority"])
                startUpdatePriorityTransition(async () => {
                  const result = await updateTicket({
                    id: ticket.id,
                    priority: value as TicketDetail["priority"],
                  })

                  if (!result.success) {
                    toast.error(result.error ?? "Failed to update priority")
                    setPriority(previous)
                    return
                  }

                  toast.success("Priority updated")
                  router.refresh()
                })
              }}
              disabled={isUpdatingPriority}
            >
              <SelectTrigger className="rounded-2xl border-border/60 bg-background/80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="pt-1">
              <TicketPriorityBadge priority={priority} />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground/80">
              Assignee
            </Label>
            <Select
              value={assignee}
              onValueChange={(value) => {
                const previous = assignee
                setAssignee(value)
                startUpdateAssignTransition(async () => {
                  const assignedToId = value === "unassigned" ? null : value
                  const result = await assignTicket({
                    ticketId: ticket.id,
                    assignedToId,
                  })

                  if (!result.success) {
                    toast.error(result.error ?? "Failed to update assignment")
                    setAssignee(previous)
                    return
                  }

                  toast.success("Assignment updated")
                  router.refresh()
                })
              }}
              disabled={isUpdatingAssignment}
            >
              <SelectTrigger className="rounded-2xl border-border/60 bg-background/80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {assignableUsers.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {ticket.assignedTo ? (
              <p className="text-xs text-muted-foreground">
                Currently assigned to {ticket.assignedTo.firstName}{" "}
                {ticket.assignedTo.lastName}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">No assignee yet</p>
            )}
          </div>

          <Separator className="border-dashed" />

          <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground/80">
            <span className="font-semibold text-foreground">{caseNumber}</span>
            <span className="hidden text-muted-foreground/50 sm:inline">•</span>
            <TicketCategoryBadge category={ticket.category} />
            <span className="hidden text-muted-foreground/50 sm:inline">•</span>
            <span>Created {createdAt.toLocaleDateString()}</span>
          </div>
          {status !== "CLOSED" ? (
            <CloseTicketButton ticketId={ticket.id} />
          ) : null}
        </CardContent>
      </Card>

      <Card className="border border-border/60 bg-muted/30 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">Requester</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <p className="font-medium text-foreground">
              {ticket.user.firstName} {ticket.user.lastName}
            </p>
            <p className="text-muted-foreground">{ticket.user.email}</p>
          </div>
          <Separator className="border-dashed" />
          <div className="space-y-1 text-xs uppercase tracking-widest text-muted-foreground/70">
            <p>Created {createdAt.toLocaleString()}</p>
            <p>Last updated {updatedAt.toLocaleString()}</p>
            {closedAt ? <p>Closed {closedAt.toLocaleString()}</p> : null}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
