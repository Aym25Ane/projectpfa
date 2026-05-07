"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { SellerType } from "@prisma/client"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { X } from "lucide-react"

import type { CreateUserSchema } from "@/schemas/user-schema"

import { createUserSchema } from "@/schemas/user-schema"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Icons } from "@/components/icons"
import { createUser } from "../_lib/actions"
import { CreateUserForm } from "./create-user-form"

interface CreateUserSheetProps
  extends React.ComponentPropsWithRef<typeof Sheet> {}

export function CreateUserSheet({ ...props }: CreateUserSheetProps) {
  const [isCreatePending, startCreateTransition] = React.useTransition()

  const form = useForm<CreateUserSchema>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      phone: "",
      roleId: "",
      affiliateId: null,
      commissionRate: null,
      isVerifiedByAdmin: true,
      sellerType: SellerType.NORMAL,
      warehouseId: null,
      warehouseIds: [],
      vehicleType: null,
      vehiclePlate: null,
    },
  })

  function onSubmit(input: CreateUserSchema) {
    startCreateTransition(async () => {
      const result = await createUser(input)

      if (result.error) {
        toast.error(result.error)
        return
      }

      props.onOpenChange?.(false)
      form.reset()
      toast.success("User created successfully")
    })
  }

  return (
    <Sheet {...props}>
      <SheetContent className="flex flex-col gap-0 p-0 w-full sm:max-w-lg md:max-w-xl lg:max-w-2xl">
        {/* Close Button */}
        <SheetClose className="absolute right-4 top-4 z-10 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-secondary">
          <X className="h-5 w-5" />
          <span className="sr-only">Close</span>
        </SheetClose>

        <SheetHeader className="px-4 pt-6 pb-4 sm:px-6 border-b">
          <SheetTitle className="text-xl">Create User</SheetTitle>
          <SheetDescription>
            Add a new user to the system. Fill in the required information
            below.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1 px-4 py-4 sm:px-6">
          <CreateUserForm form={form} onSubmit={onSubmit}>
            <SheetFooter className="flex-col-reverse gap-2 pt-6 sm:flex-row sm:justify-end sm:space-x-2">
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full sm:w-auto"
                >
                  Cancel
                </Button>
              </SheetClose>
              <Button
                type="submit"
                disabled={isCreatePending}
                className="w-full sm:w-auto"
              >
                {isCreatePending && (
                  <Icons.spinner
                    className="mr-2 size-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Create User
              </Button>
            </SheetFooter>
          </CreateUserForm>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
