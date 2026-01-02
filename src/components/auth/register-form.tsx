"use client"

import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType, RegisterFormType } from "@/types"

import { RegisterSchema } from "@/schemas/register-schema"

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

  const form = useForm<RegisterFormType>({
    resolver: zodResolver(RegisterSchema),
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
  const { isSubmitting, isDirty } = form.formState
  const isDisabled = isSubmitting || !isDirty // Disable button if form is unchanged or submitting

  const shared = dictionary.shared ?? {}
  const fields = shared.fields ?? {}
  const links = shared.links ?? {}
  const signUpCopy = dictionary.signUp ?? {}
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

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
        <div className="grid gap-2">
          <div className="grid grid-cols-2 gap-2">
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {fields.firstName?.label ?? "First Name"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      placeholder={fields.firstName?.placeholder ?? "John"}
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
                  <FormLabel>{fields.lastName?.label ?? "Last Name"}</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      placeholder={fields.lastName?.placeholder ?? "Doe"}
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
                <FormLabel>{fields.storeName?.label ?? "Store Name"}</FormLabel>
                <FormControl>
                  <Input
                    type="text"
                    placeholder={fields.storeName?.placeholder ?? "My Store"}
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
                <FormLabel>{fields.email?.label ?? "Email"}</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder={
                      fields.email?.placeholder ?? "name@example.com"
                    }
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
                <FormLabel>{fields.phone?.label ?? "Phone Number"}</FormLabel>
                <FormControl>
                  <Input
                    type="tel"
                    placeholder={fields.phone?.placeholder ?? "+212 600-000000"}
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
                <FormLabel>{fields.password?.label ?? "Password"}</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder={fields.password?.placeholder ?? "••••••••"}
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
            ? (signUpButton.submitting ?? "Creating account...")
            : (signUpButton.default ?? "Sign Up with Email")}
        </ButtonLoading>
        <div className="-mt-4 text-center text-sm">
          {signUpFooter.text ?? "Already have an account?"}{" "}
          <Link
            href={ensureLocalizedPathname(
              // Include redirect pathname if available, otherwise default to "/sign-in"
              redirectPathname
                ? ensureRedirectPathname("/sign-in", redirectPathname)
                : "/sign-in",
              locale
            )}
            className="underline"
          >
            {signUpFooter.link ?? links.signIn ?? "Sign in"}
          </Link>
        </div>
      </form>
    </Form>
  )
}
