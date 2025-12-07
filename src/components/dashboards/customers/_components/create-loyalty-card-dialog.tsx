"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { Gift, Loader2 } from "lucide-react"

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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { createLoyaltyCard } from "../_lib/actions"

const loyaltyCardSchema = z.object({
  cardNumber: z.string().optional(),
  initialPoints: z.coerce.number().min(0).default(0),
})

type LoyaltyCardFormValues = z.infer<typeof loyaltyCardSchema>

interface CreateLoyaltyCardDialogProps {
  customer: CustomerTableData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CreateLoyaltyCardDialog({
  customer,
  open,
  onOpenChange,
}: CreateLoyaltyCardDialogProps) {
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<LoyaltyCardFormValues>({
    resolver: zodResolver(loyaltyCardSchema),
    defaultValues: {
      cardNumber: "",
      initialPoints: 0,
    },
  })

  React.useEffect(() => {
    if (!open) {
      form.reset()
    }
  }, [open, form])

  function onSubmit(data: LoyaltyCardFormValues) {
    if (!customer) return

    startTransition(async () => {
      const result = await createLoyaltyCard({
        customerId: customer.id,
        cardNumber: data.cardNumber || undefined,
        initialPoints: data.initialPoints,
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
            <Gift className="h-5 w-5 text-purple-500" />
            Create Loyalty Card
          </DialogTitle>
          <DialogDescription>
            Create a loyalty card for{" "}
            <span className="font-medium">
              {customer?.name || customer?.phone}
            </span>
            . They will start earning points on their purchases.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="cardNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Card Number (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Leave blank to auto-generate"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Enter a physical card number or leave blank to generate
                    automatically.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="initialPoints"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Initial Points</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} placeholder="0" {...field} />
                  </FormControl>
                  <FormDescription>
                    Optional starting bonus points for the customer.
                  </FormDescription>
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
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Card
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
