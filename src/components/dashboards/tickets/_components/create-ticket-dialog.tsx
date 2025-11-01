"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import type { CreateTicketSchema } from "../_lib/validations"
import type { CreateTicketFormProps } from "./create-ticket-form"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { createTicket } from "../_lib/actions"
import { CreateTicketForm } from "./create-ticket-form"

interface CreateTicketDialogProps {
  children: React.ReactNode
  onOpenChange?: (open: boolean) => void
  dashboardPath?: string
  dictionary?: {
    title?: string
    description?: string
    success?: string
    error?: string
    form?: CreateTicketFormProps["dictionary"]
  }
}

export function CreateTicketDialog({
  children,
  onOpenChange,
  dictionary,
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
        toast.error(
          result.error ?? dictionary?.error ?? "Failed to create ticket."
        )
        return
      }

      if (result.success) {
        toast.success(dictionary?.success ?? "Ticket created successfully")
        handleOpenChange(false)
        router.refresh()
      }
    } catch (error) {
      console.error("Error creating ticket:", error)
      toast.error(
        dictionary?.error ?? "Failed to create ticket. Please try again."
      )
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {dictionary?.title ?? "Create Support Ticket"}
          </DialogTitle>
          <DialogDescription>
            {dictionary?.description ??
              "Create a new support ticket. All fields are required."}
          </DialogDescription>
        </DialogHeader>

        <CreateTicketForm
          onSubmit={handleSubmit}
          isSubmitting={isCreating}
          dictionary={dictionary?.form}
        />
      </DialogContent>
    </Dialog>
  )
}
