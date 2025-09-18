"use client"
import * as React from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { CreateTicketForm } from "./create-ticket-form"
import { createTicket } from "../_lib/actions"
import type { CreateTicketSchema } from "../_lib/validations"

interface CreateTicketDialogProps {
  children: React.ReactNode
  onOpenChange?: (open: boolean) => void
  dashboardPath?: string
}

export function CreateTicketDialog({ 
  children, 
  onOpenChange,
}: CreateTicketDialogProps) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    onOpenChange?.(newOpen)
  }

  const handleSubmit = async (data: CreateTicketSchema) => {
    setIsCreating(true)
    try {
      const result = await createTicket(data)
      
      if (result.error) {
        toast.error(result.error)
        return
      }

      if (result.success) {
        toast.success("Ticket created successfully")
        handleOpenChange(false)
        router.refresh()
      }
    } catch (error) {
      console.error("Error creating ticket:", error)
      toast.error("Failed to create ticket. Please try again.")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Support Ticket</DialogTitle>
          <DialogDescription>
            Create a new support ticket. All fields are required.
          </DialogDescription>
        </DialogHeader>
        
        <CreateTicketForm 
          onSubmit={handleSubmit}
          isSubmitting={isCreating}
        />
      </DialogContent>
    </Dialog>
  )
}
