"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { SellerType } from "@prisma/client"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import type { CreateUserSchema } from "@/schemas/user-schema"

import { createUserSchema } from "@/schemas/user-schema"

import { Button } from "@/components/ui/button"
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
      <SheetContent className="flex flex-col gap-6 sm:max-w-xl">
        <SheetHeader className="text-left">
          <SheetTitle>Create User</SheetTitle>
          <SheetDescription>Add a new user to the system</SheetDescription>
        </SheetHeader>
        <CreateUserForm form={form} onSubmit={onSubmit}>
          <SheetFooter className="gap-2 pt-2 sm:space-x-0">
            <SheetClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </SheetClose>
            <Button disabled={isCreatePending}>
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
      </SheetContent>
    </Sheet>
  )
}
