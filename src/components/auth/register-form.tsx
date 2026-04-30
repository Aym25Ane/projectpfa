"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Eye, EyeOff } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType, RegisterFormType } from "@/types"

import { createRegisterSchema } from "@/schemas/register-schema"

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

export function RegisterForm({ dictionary }: { dictionary: AuthDictionary }) {
  const router = useRouter()
  const params = useParams()
  const searchParams = useSearchParams()

  const signUpCopy = dictionary.signUp ?? {}
  const schemaErrors = signUpCopy.schemaErrors ?? {}

  const LocalizedRegisterSchema = useMemo(
    () => createRegisterSchema(schemaErrors),
    [schemaErrors]
  )

  const form = useForm<RegisterFormType>({
    resolver: zodResolver(LocalizedRegisterSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      storeName: "",
      email: "",
      phone: "",
      password: "",
    },
  })

  const locale = params.lang as LocaleType
  const redirectPathname = searchParams.get("redirectTo")
  const [showPassword, setShowPassword] = useState(false)
  const { isSubmitting, isDirty } = form.formState
  const isDisabled = isSubmitting || !isDirty // Disable button if form is unchanged or submitting

  const shared = dictionary.shared ?? {}
  const fields = shared.fields ?? {}
  const links = shared.links ?? {}
  const signUpButton = signUpCopy.button ?? {}
  const signUpFooter = signUpCopy.footer ?? {}
  const signUpToast = signUpCopy.toast ?? {}

  async function onSubmit(data: RegisterFormType) {
    const { firstName, lastName, storeName, email, password, phone } = data

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Client-Locale": locale,
        },
        body: JSON.stringify({
          firstName,
          lastName,
          storeName,
          email,
          phone,
          password,
        }),
      })

      if (res && res.status >= 400) {
        const {
          issues,
          message,
        }: {
          issues?: { path: (keyof RegisterFormType)[]; message: string }[]
          message?: string
        } = await res.json()

        if (!issues) throw new Error(message ?? "An unknown error occurred.")

        // Set errors in React Hook Form based on server response
        issues.forEach((issue) => {
          const field = issue.path[0]
          form.setError(field, { type: "manual", message: issue.message })
        })
      } else {
        toast({
          title: signUpToast.successTitle ?? "Account created",
          description:
            signUpToast.successDescription ??
            "Please verify your email address and you'll receive a notification once an admin approves your account.",
        })
        router.push(
          ensureLocalizedPathname(
            redirectPathname
              ? ensureRedirectPathname("/verify-email", redirectPathname)
              : "/verify-email",
            locale
          )
        )
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: signUpToast.failureTitle ?? "Register Failed",
        description: error instanceof Error ? error.message : undefined,
      })
    }
  }

  const inputClass =
    "h-11 rounded-xl border-slate-200 bg-white/60 px-4 text-sm text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:border-green-500 focus-visible:ring-green-500/20 dark:text-slate-900"
  const labelClass = "text-sm font-semibold text-slate-700"

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5">
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelClass}>
                    {fields.firstName?.label ?? "First Name"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      placeholder={fields.firstName?.placeholder ?? "John"}
                      className={inputClass}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="lastName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={labelClass}>
                    {fields.lastName?.label ?? "Last Name"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      placeholder={fields.lastName?.placeholder ?? "Doe"}
                      className={inputClass}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="storeName"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>
                  {fields.storeName?.label ?? "Store Name"}
                </FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder={fields.storeName?.placeholder ?? "My Store"}
                    className={inputClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>
                  {fields.email?.label ?? "Email"}
                </FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder={
                      fields.email?.placeholder ?? "name@example.com"
                    }
                    className={inputClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>
                  {fields.phone?.label ?? "Phone Number"}
                </FormLabel>
                <FormControl>
                  <Input
                    type="tel"
                    placeholder={fields.phone?.placeholder ?? "+212 600-000000"}
                    className={inputClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel className={labelClass}>
                  {fields.password?.label ?? "Password"}
                </FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder={fields.password?.placeholder ?? "••••••••"}
                      className={`${inputClass} pe-11`}
                      {...field}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute inset-y-0 end-0 flex w-10 items-center justify-center text-slate-400 transition-colors hover:text-slate-600"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <ButtonLoading
          isLoading={isSubmitting}
          disabled={isDisabled}
          className="h-11 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-green-600 font-bold text-white shadow-lg shadow-red-600/20 transition-all hover:shadow-xl hover:shadow-green-600/20 hover:brightness-105 disabled:opacity-60"
        >
          {isSubmitting
            ? (signUpButton.submitting ?? "Creating account...")
            : (signUpButton.default ?? "Sign Up with Email")}
        </ButtonLoading>
        <div className="text-center text-sm text-slate-500">
          {signUpFooter.text ?? "Already have an account?"}{" "}
          <Link
            href={ensureLocalizedPathname(
              redirectPathname
                ? ensureRedirectPathname("/sign-in", redirectPathname)
                : "/sign-in",
              locale
            )}
            className="font-semibold text-green-700 transition-colors hover:text-green-900"
          >
            {signUpFooter.link ?? links.signIn ?? "Sign in"}
          </Link>
        </div>
      </form>
    </Form>
  )
}
