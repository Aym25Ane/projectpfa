"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType, VerifyEmailFormType } from "@/types"

import { VerifyEmailSchema } from "@/schemas/verify-email-schema"

import { ensureLocalizedPathname } from "@/lib/i18n"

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

export function VerifyEmailForm({
  dictionary,
}: {
  dictionary?: AuthDictionary
}) {
  const params = useParams()
  const searchParams = useSearchParams()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isVerifyingToken, setIsVerifyingToken] = useState(false)
  const form = useForm<VerifyEmailFormType>({
    resolver: zodResolver(VerifyEmailSchema),
    defaultValues: {
      email: "",
    },
  })

  const locale = params.lang as LocaleType
  const token = useMemo(() => searchParams.get("token"), [searchParams])
  const emailFromParams = useMemo(
    () => searchParams.get("email") ?? "",
    [searchParams]
  )
  const shared = dictionary?.shared
  const fields: AuthDictionary["shared"]["fields"] | undefined = shared?.fields
  const links: AuthDictionary["shared"]["links"] | undefined = shared?.links
  const verifyEmailCopy: AuthDictionary["verifyEmail"] | undefined =
    dictionary?.verifyEmail
  const toastCopy: AuthDictionary["verifyEmail"]["toast"] | undefined =
    verifyEmailCopy?.toast
  const verifyTokenCopy:
    | AuthDictionary["verifyEmail"]["verifyToken"]
    | undefined = verifyEmailCopy?.verifyToken
  const footerCopy: AuthDictionary["verifyEmail"]["footer"] | undefined =
    verifyEmailCopy?.footer
  const buttonCopy: AuthDictionary["verifyEmail"]["button"] | undefined =
    verifyEmailCopy?.button
  const verifyTokenSuccessTitle =
    verifyTokenCopy?.successTitle ?? "Email verified"
  const verifyTokenSuccessDescription =
    verifyTokenCopy?.successDescription ??
    "Your email is confirmed. You can sign in once an admin approves your account."
  const verifyTokenFailureTitle =
    verifyTokenCopy?.failureTitle ?? "Verification failed"
  const verifyTokenFailureDescription =
    verifyTokenCopy?.failureDescription ??
    "We could not verify this link. Request a new email and try again."
  const verifyTokenUnexpectedErrorDescription =
    verifyTokenCopy?.unexpectedError ??
    "Something went wrong while verifying your email."

  useEffect(() => {
    if (emailFromParams) {
      form.setValue("email", emailFromParams)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emailFromParams])

  useEffect(() => {
    if (!token) return

    let ignore = false
    const verify = async () => {
      setIsVerifyingToken(true)
      try {
        const response = await fetch(`/api/auth/verify-email?token=${token}`)
        const data: { message?: string } = await response
          .json()
          .catch(() => ({}))

        if (ignore) return

        if (response.ok) {
          toast({
            title: verifyTokenSuccessTitle,
            description: data.message || verifyTokenSuccessDescription,
          })
        } else {
          toast({
            title: verifyTokenFailureTitle,
            description: data.message || verifyTokenFailureDescription,
            variant: "destructive",
          })
        }
      } catch (error) {
        if (ignore) return
        console.error("VerifyEmailForm token verification error:", error)
        toast({
          title: verifyTokenFailureTitle,
          description: verifyTokenUnexpectedErrorDescription,
          variant: "destructive",
        })
      } finally {
        if (!ignore) {
          setIsVerifyingToken(false)
        }
      }
    }

    void verify()

    return () => {
      ignore = true
    }
  }, [
    token,
    verifyTokenFailureDescription,
    verifyTokenFailureTitle,
    verifyTokenSuccessDescription,
    verifyTokenSuccessTitle,
    verifyTokenUnexpectedErrorDescription,
  ])

  async function onSubmit(data: VerifyEmailFormType) {
    try {
      setIsSubmitting(true)
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      })

      const payload: { message?: string } = await response
        .json()
        .catch(() => ({}))

      if (!response.ok) {
        throw new Error(payload.message || "Failed to send verification email.")
      }

      toast({
        title: toastCopy?.successTitle ?? "Check your email",
        description:
          payload.message ||
          toastCopy?.successDescription ||
          "If that email exists, you will receive a verification link shortly.",
      })
    } catch (error) {
      toast({
        variant: "destructive",
        title: toastCopy?.failureTitle ?? "Something went wrong",
        description:
          error instanceof Error
            ? error.message
            : toastCopy?.failureDescription,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{fields?.email?.label ?? "Email"}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder={fields?.email?.placeholder ?? "name@example.com"}
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <ButtonLoading
          type="submit"
          isLoading={isSubmitting}
          disabled={isVerifyingToken || isSubmitting}
        >
          {isSubmitting
            ? (buttonCopy?.submitting ?? "Sending...")
            : (buttonCopy?.default ?? "Send verification email")}
        </ButtonLoading>

        <div className="grid gap-2 text-center text-sm text-muted-foreground">
          <p>
            {footerCopy?.alreadyVerified ?? "Already verified?"}{" "}
            <Link
              href={ensureLocalizedPathname("/sign-in", locale)}
              className="underline"
            >
              {footerCopy?.signIn ?? links?.signIn ?? "Sign in"}
            </Link>
          </p>
          <p>
            {footerCopy?.doThisLater ?? "Need to do this later?"}{" "}
            <Link
              href={ensureLocalizedPathname(
                process.env.NEXT_PUBLIC_HOME_PATHNAME || "/",
                locale
              )}
              className="underline"
            >
              {footerCopy?.returnHome ?? links?.home ?? "Return home"}
            </Link>
          </p>
        </div>

        {isVerifyingToken ? (
          <p className="text-center text-xs text-muted-foreground">
            {verifyEmailCopy?.verifyingMessage ??
              "We are confirming your verification link. This usually takes a few seconds."}
          </p>
        ) : null}
      </form>
    </Form>
  )
}
