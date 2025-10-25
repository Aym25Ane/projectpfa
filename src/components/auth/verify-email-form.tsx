"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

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

export function VerifyEmailForm() {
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
        const data: { message?: string } = await response.json().catch(() => ({}))

        if (ignore) return

        if (response.ok) {
          toast({
            title: "Email verified",
            description:
              data.message ||
              "Your email is confirmed. You can sign in once an admin approves your account.",
          })
        } else {
          toast({
            title: "Verification failed",
            description:
              data.message ||
              "We could not verify this link. Request a new email and try again.",
            variant: "destructive",
          })
        }
      } catch (error) {
        if (ignore) return
        console.error("VerifyEmailForm token verification error:", error)
        toast({
          title: "Verification failed",
          description: "Something went wrong while verifying your email.",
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
  }, [token])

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

      const payload: { message?: string } = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          payload.message || "Failed to send verification email."
        )
      }

      toast({
        title: "Check your email",
        description:
          payload.message ||
          "If that email exists, you will receive a verification link shortly.",
      })
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Something went wrong",
        description: error instanceof Error ? error.message : undefined,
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
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="name@example.com"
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
          Send verification email
        </ButtonLoading>

        <div className="grid gap-2 text-center text-sm text-muted-foreground">
          <p>
            Already verified?{" "}
            <Link
              href={ensureLocalizedPathname(
                "/sign-in",
                locale
              )}
              className="underline"
            >
              Sign in
            </Link>
          </p>
          <p>
            Need to do this later?{" "}
            <Link
              href={ensureLocalizedPathname(
                process.env.NEXT_PUBLIC_HOME_PATHNAME || "/",
                locale
              )}
              className="underline"
            >
              Return home
            </Link>
          </p>
        </div>

        {isVerifyingToken ? (
          <p className="text-center text-xs text-muted-foreground">
            We are confirming your verification link. This usually takes a few
            seconds.
          </p>
        ) : null}
      </form>
    </Form>
  )
}
