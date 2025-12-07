"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Ban, Loader2 } from "lucide-react"

import type { CustomerTableData } from "../_lib/types"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { blacklistCustomer } from "../_lib/actions"

const blacklistSchema = z.object({
  reason: z.string().min(1, "Please provide a reason for blacklisting"),
})

type BlacklistFormValues = z.infer<typeof blacklistSchema>

interface BlacklistCustomerDialogProps {
  customer: CustomerTableData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BlacklistCustomerDialog({
  customer,
  open,
  onOpenChange,
}: BlacklistCustomerDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<BlacklistFormValues>({
    resolver: zodResolver(blacklistSchema),
    defaultValues: {
      reason: "",
    },
  })

  React.useEffect(() => {
    if (!open) {
      form.reset()
    }
  }, [open, form])

  function onSubmit(data: BlacklistFormValues) {
    if (!customer) return

    startTransition(async () => {
      const result = await blacklistCustomer({
        id: customer.id,
        reason: data.reason,
      })

      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success(result.success)
        onOpenChange(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ban className="h-5 w-5 text-orange-500" />
            Blacklist Customer
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to blacklist{" "}
            <span className="font-medium">
              {customer?.name || customer?.phone}
            </span>
            ? They will be flagged and restricted from placing orders.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason for blacklisting</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Enter the reason for blacklisting this customer..."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Blacklist Customer
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
