"use client"

import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { ForgotPasswordFormType, LocaleType } from "@/types"

import { ForgotPasswordSchema } from "@/schemas/forgot-passward-schema"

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

export function ForgotPasswordForm({
  dictionary,
}: {
  dictionary?: AuthDictionary
}) {
  const params = useParams()
  const searchParams = useSearchParams()

  const form = useForm<ForgotPasswordFormType>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  })

  const locale = params.lang as LocaleType
  const redirectPathname = searchParams.get("redirectTo")
  const { isSubmitting, isDirty } = form.formState
  const isDisabled = isSubmitting || !isDirty // Disable button if form is unchanged or submitting

  const shared = dictionary?.shared
  const fields: AuthDictionary["shared"]["fields"] | undefined = shared?.fields
  const links: AuthDictionary["shared"]["links"] | undefined = shared?.links
  const forgotPassword: AuthDictionary["forgotPassword"] | undefined =
    dictionary?.forgotPassword
  const buttonCopy: AuthDictionary["forgotPassword"]["button"] | undefined =
    forgotPassword?.button
  const toastCopy: AuthDictionary["forgotPassword"]["toast"] | undefined =
    forgotPassword?.toast
  const defaultSuccessDescription =
    "If that email exists, you'll receive reset instructions shortly."

  async function onSubmit(data: ForgotPasswordFormType) {
    try {
      const response = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Locale": locale,
        },
        body: JSON.stringify(data),
      })

      const payload: { message?: string } = await response
        .json()
        .catch(() => ({}))

      if (!response.ok) {
        if (response.status === 400) {
          form.setError("email", {
            message:
              payload.message ||
              fields?.email?.validationError ||
              "Please enter a valid email address.",
          })
        }
        throw new Error(
          payload.message ||
            toastCopy?.failureDescription ||
            "Unable to send password reset instructions."
        )
      }

      form.reset(data)

      toast({
        title: toastCopy?.successTitle || "Check your email",
        description:
          payload.message ||
          toastCopy?.successDescription ||
          defaultSuccessDescription,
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
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{fields?.email?.label || "Email"}</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder={
                      fields?.email?.placeholder || "name@example.com"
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
            ? buttonCopy?.submitting || "Sending..."
            : buttonCopy?.default || "Send instructions"}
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
