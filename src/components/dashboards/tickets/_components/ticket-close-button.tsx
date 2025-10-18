"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Lock } from "lucide-react"

import { Button } from "@/components/ui/button"
import { updateTicket } from "../_lib/actions"

interface CloseTicketButtonProps {
  ticketId: string
}

export function CloseTicketButton({ ticketId }: CloseTicketButtonProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handleClose = () => {
    startTransition(async () => {
      const result = await updateTicket({ id: ticketId, status: "CLOSED" })

      if (!result.success) {
        toast.error(result.error ?? "Failed to close ticket")
        return
      }

      toast.success("Ticket closed")
      router.refresh()
    })
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="gap-2"
      disabled={isPending}
      onClick={handleClose}
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : (
        <Lock className="size-4" aria-hidden />
      )}
      Close ticket
    </Button>
  )
}
