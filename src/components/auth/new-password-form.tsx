"use client"

import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType, NewPasswordFormType } from "@/types"

import { NewPasswordSchema } from "@/schemas/new-passward-schema"

import { ensureLocalizedPathname } from "@/lib/i18n"
import { ensureRedirectPathname } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import { ButtonLoading } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

type AuthDictionary = NonNullable<DictionaryType["auth"]>

export function NewPasswordForm({
  dictionary,
}: {
  dictionary?: AuthDictionary
}) {
  const params = useParams()
  const searchParams = useSearchParams()

  const form = useForm<NewPasswordFormType>({
    resolver: zodResolver(NewPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const locale = params.lang as LocaleType
  const redirectPathname = searchParams.get("redirectTo")
  const { isSubmitting, isDirty } = form.formState
  const isDisabled = isSubmitting || !isDirty // Disable button if form is unchanged or submitting

  const shared = dictionary?.shared
  const fields: AuthDictionary["shared"]["fields"] | undefined = shared?.fields
  const links: AuthDictionary["shared"]["links"] | undefined = shared?.links
  const newPasswordCopy: AuthDictionary["newPassword"] | undefined =
    dictionary?.newPassword
  const buttonCopy: AuthDictionary["newPassword"]["button"] | undefined =
    newPasswordCopy?.button
  const toastCopy: AuthDictionary["newPassword"]["toast"] | undefined =
    newPasswordCopy?.toast
  const missingTokenCopy:
    | AuthDictionary["newPassword"]["missingToken"]
    | undefined = newPasswordCopy?.missingToken
  const defaultMissingTokenDescription =
    "The reset link is incomplete or has already been used. Request a new reset email."
  const defaultErrorMessage = "We couldn't reset your password with that link."

  async function onSubmit(data: NewPasswordFormType) {
    const token = searchParams.get("token")

    if (!token) {
      toast({
        variant: "destructive",
        title: missingTokenCopy?.title ?? "Missing token",
        description:
          missingTokenCopy?.description ?? defaultMissingTokenDescription,
      })
      return
    }

    try {
      const response = await fetch("/api/auth/password/new", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...data, token }),
      })

      const payload: { message?: string } = await response
        .json()
        .catch(() => ({}))

      if (!response.ok) {
        if (response.status === 400) {
          const errorMessage =
            payload.message ||
            fields?.password?.validationError ||
            defaultErrorMessage
          form.setError("password", {
            message: errorMessage,
          })
          form.setError("confirmPassword", {
            message:
              payload.message ||
              fields?.confirmPassword?.validationError ||
              defaultErrorMessage,
          })
        }
        throw new Error(
          payload.message ||
            toastCopy?.failureDescription ||
            "Unable to update your password right now."
        )
      }

      form.reset({ password: "", confirmPassword: "" })

      toast({
        title: toastCopy?.successTitle || "Password updated",
        description:
          payload.message ||
          toastCopy?.successDescription ||
          "Your password has been updated. You can now sign in with the new credentials.",
      })
    } catch (error) {
      toast({
        variant: "destructive",
        title: toastCopy?.failureTitle || "Something went wrong",
        description:
          error instanceof Error
            ? error.message
            : toastCopy?.failureDescription,
      })
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
        <div className="grid gap-2">
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{fields?.password?.label || "Password"}</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder={fields?.password?.placeholder || "••••••••"}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {fields?.confirmPassword?.label || "Confirm Password"}
                </FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder={
                      fields?.confirmPassword?.placeholder || "••••••••"
                    }
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <ButtonLoading isLoading={isSubmitting} disabled={isDisabled}>
          {isSubmitting
            ? buttonCopy?.submitting || "Updating..."
            : buttonCopy?.default || "Set new password"}
        </ButtonLoading>
        <Link
          href={ensureLocalizedPathname(
            // Include redirect pathname if available, otherwise default to "/sign-in"
            redirectPathname
              ? ensureRedirectPathname("/sign-in", redirectPathname)
              : "/sign-in",
            locale
          )}
          className="-mt-4 text-center text-sm underline"
        >
          {links?.backToSignIn || "Back to Sign in"}
        </Link>
      </form>
    </Form>
  )
}
