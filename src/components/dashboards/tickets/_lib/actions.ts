"use server"

import { revalidateTag } from "next/cache"
import { auth } from "@/auth"

import type { z } from "zod"

import { requirePermission } from "@/lib/authorize"
import { db } from "@/lib/prisma"

import {
  assignTicketSchema,
  bulkUpdateTicketsSchema,
  createMessageSchema,
  createTicketSchema,
  updateTicketSchema,
} from "./validations"

export type ActionResult<T = any> = {
  success: boolean
  data?: T
  error?: string
}

export async function createTicket(
  input: z.infer<typeof createTicketSchema>
): Promise<ActionResult<{ ticketId: string }>> {
  try {
    await requirePermission("support:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedData = createTicketSchema.parse(input)

    const ticket = await db.supportTicket.create({
      data: {
        title: validatedData.title,
        description: validatedData.description,
        category: validatedData.category,
        priority: validatedData.priority,
        userId: session.user.id,
      },
    })

    revalidateTag("tickets")

    return {
      success: true,
      data: { ticketId: ticket.id },
    }
  } catch (error) {
    console.error("Error creating ticket:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create ticket",
    }
  }
}

export async function updateTicket(
  input: z.infer<typeof updateTicketSchema>
): Promise<ActionResult> {
  try {
    await requirePermission("support:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedData = updateTicketSchema.parse(input)

    // Check if user can update this ticket
    const ticket = await db.supportTicket.findUnique({
      where: { id: validatedData.id },
      select: { userId: true, status: true },
    })

    if (!ticket) {
      return { success: false, error: "Ticket not found" }
    }

    // Check permissions
    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      include: { role: true },
    })

    const roleNames = userRoles.map((ur) => ur.role.name?.toUpperCase() ?? "")
    const isAdmin = roleNames.includes("ADMIN")
    const isSupport = roleNames.includes("SUPPORT")
    const canManage = isAdmin || isSupport
    const isOwner = ticket.userId === session.user.id

    if (!canManage && !isOwner) {
      return { success: false, error: "Not authorized to update this ticket" }
    }

    // Users can only close their own tickets, admins can do anything
    if (
      !canManage &&
      validatedData.status &&
      validatedData.status !== "CLOSED"
    ) {
      return { success: false, error: "Users can only close their own tickets" }
    }

    const updateData: any = {}
    if (validatedData.title) updateData.title = validatedData.title
    if (validatedData.status) {
      updateData.status = validatedData.status
      if (validatedData.status === "CLOSED") {
        updateData.closedAt = new Date()
      } else if (ticket.status === "CLOSED") {
        updateData.closedAt = null
      }
    }
    if (validatedData.priority && canManage)
      updateData.priority = validatedData.priority
    if (validatedData.category && canManage)
      updateData.category = validatedData.category
    if (validatedData.assignedToId !== undefined && isAdmin) {
      updateData.assignedToId = validatedData.assignedToId
    }

    await db.supportTicket.update({
      where: { id: validatedData.id },
      data: updateData,
    })

    revalidateTag("tickets")
    revalidateTag(`ticket-${validatedData.id}`)

    return { success: true }
  } catch (error) {
    console.error("Error updating ticket:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update ticket",
    }
  }
}

export async function createMessage(
  input: z.infer<typeof createMessageSchema>
): Promise<ActionResult> {
  try {
    await requirePermission("support:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    const validatedData = createMessageSchema.parse(input)

    // Check if user can message this ticket
    const ticket = await db.supportTicket.findUnique({
      where: { id: validatedData.ticketId },
      select: { userId: true, assignedToId: true },
    })

    if (!ticket) {
      return { success: false, error: "Ticket not found" }
    }

    // Check permissions
    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      include: { role: true },
    })

    const roleNames = userRoles.map((ur) => ur.role.name?.toUpperCase() ?? "")
    const isAdmin = roleNames.includes("ADMIN")
    const isSupport = roleNames.includes("SUPPORT")
    const isAgent = isAdmin || isSupport
    const isOwner = ticket.userId === session.user.id
    const isAssigned = ticket.assignedToId === session.user.id

    if (!isAgent && !isOwner && !isAssigned) {
      return { success: false, error: "Not authorized to message this ticket" }
    }

    // Only admins can create internal notes
    const isInternal = validatedData.isInternal && isAgent

    await db.ticketMessage.create({
      data: {
        content: validatedData.content,
        isInternal,
        ticketId: validatedData.ticketId,
        authorId: session.user.id,
      },
    })

    // Update ticket's updatedAt timestamp
    await db.supportTicket.update({
      where: { id: validatedData.ticketId },
      data: { updatedAt: new Date() },
    })

    revalidateTag("tickets")
    revalidateTag(`ticket-${validatedData.ticketId}`)

    return { success: true }
  } catch (error) {
    console.error("Error creating message:", error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to create message",
    }
  }
}

export async function assignTicket(
  input: z.infer<typeof assignTicketSchema>
): Promise<ActionResult> {
  try {
    await requirePermission("support:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // Check if user is admin
    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      include: { role: true },
    })

    const isAdmin = userRoles.some(
      (ur) => (ur.role.name?.toUpperCase() ?? "") === "ADMIN"
    )
    if (!isAdmin) {
      return { success: false, error: "Only admins can assign tickets" }
    }

    const validatedData = assignTicketSchema.parse(input)

    await db.supportTicket.update({
      where: { id: validatedData.ticketId },
      data: {
        assignedToId: validatedData.assignedToId,
        status: validatedData.assignedToId ? "IN_PROGRESS" : "OPEN",
      },
    })

    revalidateTag("tickets")
    revalidateTag(`ticket-${validatedData.ticketId}`)

    return { success: true }
  } catch (error) {
    console.error("Error assigning ticket:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to assign ticket",
    }
  }
}

export async function bulkUpdateTickets(
  input: z.infer<typeof bulkUpdateTicketsSchema>
): Promise<ActionResult> {
  try {
    await requirePermission("support:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // Check if user is admin
    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      include: { role: true },
    })

    const isAdmin = userRoles.some(
      (ur) => (ur.role.name?.toUpperCase() ?? "") === "ADMIN"
    )
    if (!isAdmin) {
      return { success: false, error: "Only admins can bulk update tickets" }
    }

    const validatedData = bulkUpdateTicketsSchema.parse(input)

    const updateData: any = {}
    if (validatedData.status) {
      updateData.status = validatedData.status
      if (validatedData.status === "CLOSED") {
        updateData.closedAt = new Date()
      }
    }
    if (validatedData.priority) updateData.priority = validatedData.priority
    if (validatedData.assignedToId !== undefined) {
      updateData.assignedToId = validatedData.assignedToId
    }

    await db.supportTicket.updateMany({
      where: {
        id: { in: validatedData.ticketIds },
      },
      data: updateData,
    })

    revalidateTag("tickets")

    return { success: true }
  } catch (error) {
    console.error("Error bulk updating tickets:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to bulk update tickets",
    }
  }
}

export async function deleteTicket(ticketId: string): Promise<ActionResult> {
  try {
    await requirePermission("support:manage")

    const session = await auth()
    if (!session?.user?.id) {
      return { success: false, error: "Unauthorized" }
    }

    // Check if user is admin
    const userRoles = await db.userRole.findMany({
      where: { userId: session.user.id },
      include: { role: true },
    })

    const isAdmin = userRoles.some(
      (ur) => (ur.role.name?.toUpperCase() ?? "") === "ADMIN"
    )
    if (!isAdmin) {
      return { success: false, error: "Only admins can delete tickets" }
    }

    await db.supportTicket.delete({
      where: { id: ticketId },
    })

    revalidateTag("tickets")

    return { success: true }
  } catch (error) {
    console.error("Error deleting ticket:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete ticket",
    }
  }
}
