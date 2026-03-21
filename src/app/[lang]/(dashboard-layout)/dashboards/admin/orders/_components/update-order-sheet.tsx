"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { UpdateOrderSchema } from "../_lib/validations"
import type { OrderWithRelations } from "./orders-table-columns"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { updateOrder } from "../_lib/actions"
import { updateOrderSchema } from "../_lib/validations"

interface UpdateOrderSheetProps
  extends React.ComponentPropsWithoutRef<typeof Sheet> {
  order: OrderWithRelations | null
}

export function UpdateOrderSheet({
  order,
  onOpenChange,
  ...props
}: UpdateOrderSheetProps) {
  const [isUpdatePending, startUpdateTransition] = React.useTransition()

  const form = useForm<UpdateOrderSchema>({
    resolver: zodResolver(updateOrderSchema),
    defaultValues: {
      id: 0,
      status: "NOT_CONFIRMED",
      paymentStatus: "UNPAID",
      notes: "",
      deliveryPersonId: "",
    },
  })

  React.useEffect(() => {
    if (order) {
      form.reset({
        id: order.id,
        status: order.status as any,
        paymentStatus: order.paymentStatus as any,
        notes: order.notes || "",
        deliveryPersonId: order.deliveryPersonId || "",
      })
    }
  }, [order, form])

  function onSubmit(input: UpdateOrderSchema) {
    startUpdateTransition(async () => {
      const { error } = await updateOrder(input)

      if (error) {
        toast.error(error)
        return
      }

      form.reset()
      onOpenChange?.(false)
      toast.success("Order updated successfully")
    })
  }

  return (
    <Sheet onOpenChange={onOpenChange} {...props}>
      <SheetContent className="flex flex-col gap-6 sm:max-w-md">
        <SheetHeader className="text-left">
          <SheetTitle>Update Order</SheetTitle>
          <SheetDescription>
            Update the order details and status
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="orderNumber">Order Number</Label>
                <Input
                  id="orderNumber"
                  value={order?.orderNumber || ""}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="customer">Customer</Label>
                <Input
                  id="customer"
                  value={
                    order
                      ? `${order.customer.name} - ${order.customer.phone}`
                      : ""
                  }
                  disabled
                  className="bg-muted"
                />
              </div>
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Order Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select order status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="NOT_CONFIRMED">
                          Not Confirmed
                        </SelectItem>
                        <SelectItem value="FORCE_CONFIRMED">
                          Force Confirmed
                        </SelectItem>
                        <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paymentStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Status</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select payment status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="UNPAID">Unpaid</SelectItem>
                        <SelectItem value="PAID">Paid</SelectItem>
                        <SelectItem value="REFUNDED">Refunded</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="deliveryPersonId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Person ID (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="Enter delivery person ID"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder="Add any notes about this order"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <SheetFooter className="gap-2 pt-2 sm:space-x-0">
              <SheetClose asChild>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </SheetClose>
              <Button disabled={isUpdatePending}>
                {isUpdatePending && (
                  <div className="mr-2 size-4 animate-spin rounded-full border-2 border-background border-t-foreground" />
                )}
                Update Order
              </Button>
            </SheetFooter>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
