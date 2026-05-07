"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { getSession, signIn } from "next-auth/react"
import { useForm } from "react-hook-form"
import { Eye, EyeOff } from "lucide-react"

import type { DictionaryType } from "@/lib/get-dictionary"
import type { LocaleType, SignInFormType } from "@/types"

import { SignInSchema } from "@/schemas/sign-in-schema"

import { mapAuthErrorToMessage } from "@/constants/auth-errors"
import { ensureLocalizedPathname } from "@/lib/i18n"
import { ensureRedirectPathname } from "@/lib/utils"

import { toast } from "@/hooks/use-toast"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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

export function SignInForm({ dictionary }: { dictionary: AuthDictionary }) {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const redirectPathname =
    searchParams.get("redirectTo") ||
    process.env.NEXT_PUBLIC_HOME_PATHNAME ||
    "/"

  const form = useForm<SignInFormType>({
    resolver: zodResolver(SignInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const locale = params.lang as LocaleType
  // Combine both loading states - disable form during submission AND redirect
  const isLoading = isSubmitting || isRedirecting
  const isDisabled = isLoading

  const shared = dictionary.shared ?? {}
  const fields = shared.fields ?? {}
  const links = shared.links ?? {}
  const signInCopy = dictionary.signIn ?? {}
  const signInButton = signInCopy.button ?? {}
  const signInFooter = signInCopy.footer ?? {}
  const signInToast = signInCopy.toast ?? {}
  const signInErrors = signInCopy.errors ?? {}
  const signInAlert = signInCopy.alert ?? {}
  const redirectingMessage =
    signInCopy.redirectingMessage ?? "Redirecting to your dashboard..."
  const defaultErrorMessage =
    signInErrors.default ?? signInToast.failureDescription ?? "Sign-in failed"
  const isDashboardPath = (value: string) =>
    value.includes("/delivery") ||
    value === "/dashboards" ||
    value.endsWith("/dashboards") ||
    value.includes("/dashboards/")

  const onSubmit = async (data: SignInFormType) => {
    setIsSubmitting(true)
    setAuthError(null)
    console.log(`[SIGN-IN] Attempting sign-in for email: ${data.email}`)
    form.clearErrors()

    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false, // Prevent automatic redirect to handle it manually
      })

      console.log(`[SIGN-IN] SignIn result:`, result)

      if (result?.error) {
        console.log(`[SIGN-IN] Sign-in failed with error: ${result.error}`)
        setIsRedirecting(false) // Reset redirect state on error
        const message = mapAuthErrorToMessage(result.code, result.error, {
          invalid_input:
            signInErrors.invalidCredentials ?? signInErrors.default,
          invalid_credentials:
            signInErrors.invalidCredentials ?? signInErrors.default,
          email_not_verified:
            signInErrors.emailNotVerified ?? signInErrors.default,
          admin_not_verified:
            signInErrors.adminNotVerified ?? signInErrors.default,
          credentials: signInErrors.invalidCredentials ?? signInErrors.default,
          default: defaultErrorMessage,
        })
        setAuthError(message)

        if (
          result.code === "invalid_credentials" ||
          result.code === "invalid_input" ||
          result.code === "credentials"
        ) {
          form.setError("email", { message })
          form.setError("password", { message })
        } else if (
          result.code === "email_not_verified" ||
          result.code === "admin_not_verified"
        ) {
          form.setError("email", { message })

          if (result.code === "email_not_verified") {
            try {
              await fetch("/api/auth/verify-email", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ email: data.email }),
              })
            } catch (resendError) {
              console.error(
                "[SIGN-IN] Failed to trigger verification resend:",
                resendError
              )
            }

            const verifyPathname = redirectPathname
              ? ensureRedirectPathname("/verify-email", redirectPathname)
              : "/verify-email"
            const localizedVerifyPath = ensureLocalizedPathname(
              verifyPathname,
              locale
            )
            const separator = localizedVerifyPath.includes("?") ? "&" : "?"
            const verifyUrl = `${localizedVerifyPath}${separator}email=${encodeURIComponent(data.email)}`

            router.push(verifyUrl)
          }
        }

        toast({
          title: signInToast.failureTitle ?? "Sign-in failed",
          description: message,
          variant: "destructive",
        })
        return
      } else {
        console.log(`[SIGN-IN] Sign-in successful`)
        form.clearErrors()

        // Set redirecting state immediately after successful auth
        setIsRedirecting(true)

        // Get the updated session to check dashboard permissions
        const session = await getSession()
        console.log(`[SIGN-IN] Session after sign-in:`, session)

        // Handle successful sign-in with role-based redirect
        const callbackUrl = searchParams.get("callbackUrl")
        const redirectTo = searchParams.get("redirectTo")
        let redirectPath = "/en/dashboards/admin/analytics" // Default fallback

        console.log(
          `[SIGN-IN] CallbackUrl: ${callbackUrl}, RedirectTo: ${redirectTo}`
        )

        // Get user's dashboard permissions from session
        const dashboards =
          session && "dashboards" in session
            ? ((session as any).dashboards as {
                admin?: boolean
                seller?: boolean
                warehouse?: boolean
                delivery?: boolean
              })
            : null

        console.log(`[SIGN-IN] User dashboard permissions:`, dashboards)

        // Check if callback URL is valid for this user's permissions
        let isCallbackUrlValid = false
        if (callbackUrl && dashboards) {
          if (callbackUrl.includes("/dashboards/admin/") && dashboards.admin) {
            isCallbackUrlValid = true
          } else if (
            callbackUrl.includes("/dashboards/warehouse/") &&
            dashboards.warehouse
          ) {
            isCallbackUrlValid = true
          } else if (
            callbackUrl.includes("/dashboards/seller/") &&
            dashboards.seller
          ) {
            isCallbackUrlValid = true
          } else if (callbackUrl.includes("/delivery") && dashboards.delivery) {
            isCallbackUrlValid = true
          } else if (
            !isDashboardPath(callbackUrl)
          ) {
            // Non-dashboard URLs are generally safe to redirect to
            isCallbackUrlValid = true
          }
        }

        console.log(
          `[SIGN-IN] Is callback URL valid for user: ${isCallbackUrlValid}`
        )

        if (callbackUrl && isCallbackUrlValid) {
          // Use the callback URL if provided and user has access
          const localizedPath = ensureLocalizedPathname(
            callbackUrl,
            params.lang as LocaleType
          )
          redirectPath = localizedPath
        } else if (redirectTo) {
          // Use the redirectTo parameter if provided
          redirectPath = redirectTo
        } else if (dashboards) {
          // Determine redirect path based on user's dashboard permissions
          if (dashboards.admin) {
            redirectPath = ensureLocalizedPathname(
              "/dashboards/admin/analytics",
              params.lang as LocaleType
            )
          } else if (dashboards.warehouse) {
            redirectPath = ensureLocalizedPathname(
              "/dashboards/warehouse",
              params.lang as LocaleType
            )
          } else if (dashboards.seller) {
            redirectPath = ensureLocalizedPathname(
              "/dashboards/seller/content",
              params.lang as LocaleType
            )
          } else if (dashboards.delivery) {
            redirectPath = ensureLocalizedPathname(
              "/delivery",
              params.lang as LocaleType
            )
          } else {
            // No dashboard permissions - redirect to a safe page
            redirectPath = ensureLocalizedPathname(
              "/",
              params.lang as LocaleType
            )
            toast({
              title: signInToast.accessLimitedTitle ?? "Access Limited",
              description:
                signInToast.accessLimitedDescription ??
                signInToast.accessLimitedDescription ??
                "You don't have access to any dashboard. Please contact an administrator.",
              variant: "destructive",
            })
          }
        }

        console.log(`[SIGN-IN] Final redirect path: ${redirectPath}`)

        // Show success toast but keep UI in loading state during redirect
        toast({
          title: signInToast.successTitle ?? "Sign-in successful",
          description:
            signInToast.successDescription ??
            signInToast.successDescription ??
            "Redirecting to your dashboard...",
        })

        // Force redirect using window.location for production compatibility
        if (typeof window !== "undefined") {
          // Add a small delay to ensure the session is properly set
          setTimeout(() => {
            console.log(`[SIGN-IN] Redirecting to: ${redirectPath}`)
            window.location.href = redirectPath
          }, 100)
        } else {
          // Fallback for SSR - though this shouldn't happen in sign-in flow
          console.log(`[SIGN-IN] Using router.push fallback`)
          router.push(redirectPath)
        }
      }
    } catch (error) {
      setIsRedirecting(false) // Reset redirect state on error
      setAuthError(defaultErrorMessage)
      toast({
        title: signInToast.failureTitle ?? "Sign-in failed",
        description:
          signInToast.failureDescription ??
          "An unexpected error occurred. Please try again.",
        variant: "destructive",
      })
      console.error("Sign-in error:", error)
    } finally {
      // Only reset submission state - redirect state is handled in specific error cases
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    const subscription = form.watch(() => {
      setAuthError(null)
    })

    return () => subscription.unsubscribe()
  }, [form])

  return (
    <Form {...form}>
      <div className="relative">
        {/* Overlay to prevent interaction during redirect */}
        {isRedirecting && (
          <div className="absolute inset-0 z-50 flex items-center justify-center rounded-2xl bg-white/80 backdrop-blur-sm">
            <div className="space-y-3 text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-b-2 border-green-600" />
              <p className="text-sm font-medium text-slate-500">
                {redirectingMessage}
              </p>
            </div>
          </div>
        )}
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5">
          {authError ? (
            <Alert variant="destructive" className="rounded-xl text-left">
              {signInAlert.title ? (
                <AlertTitle>{signInAlert.title}</AlertTitle>
              ) : null}
              <AlertDescription>{authError}</AlertDescription>
            </Alert>
          ) : null}
          <div className="grid grow gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-semibold text-slate-700">
                    {fields.email?.label ?? "Email"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder={
                        fields.email?.placeholder ?? "name@example.com"
                      }
                      className="h-11 rounded-xl border-slate-200 bg-white/60 px-4 text-sm text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:border-green-500 focus-visible:ring-green-500/20 dark:text-slate-900"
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
                  <div className="flex items-center">
                    <FormLabel className="text-sm font-semibold text-slate-700">
                      {fields.password?.label ?? "Password"}
                    </FormLabel>
                    <Link
                      href={ensureLocalizedPathname(
                        redirectPathname
                          ? ensureRedirectPathname(
                              "/forgot-password",
                              redirectPathname
                            )
                          : "/forgot-password",
                        locale
                      )}
                      className="ms-auto text-xs font-medium text-green-700 transition-colors hover:text-green-900"
                    >
                      {signInCopy.forgotPassword ?? "Forgot your password?"}
                    </Link>
                  </div>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder={fields.password?.placeholder ?? "••••••••"}
                        className="h-11 rounded-xl border-slate-200 bg-white/60 pe-11 ps-4 text-sm text-slate-900 caret-slate-900 shadow-sm placeholder:text-slate-400 focus-visible:border-green-500 focus-visible:ring-green-500/20 dark:text-slate-900"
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
            data-testid="sign-in-submit"
            isLoading={isLoading}
            disabled={isDisabled}
            className="h-11 rounded-xl bg-gradient-to-r from-red-600 via-red-500 to-green-600 font-bold text-white shadow-lg shadow-red-600/20 transition-all hover:shadow-xl hover:shadow-green-600/20 hover:brightness-105 disabled:opacity-60"
          >
            {isRedirecting
              ? (signInButton.redirecting ?? "Redirecting...")
              : isSubmitting
                ? (signInButton.submitting ?? "Signing In...")
                : (signInButton.default ?? "Sign In with Email")}
          </ButtonLoading>
          <div className="text-center text-sm text-slate-500">
            {signInFooter.text ?? "Don't have an account?"}{" "}
            <Link
              href={ensureLocalizedPathname(
                redirectPathname
                  ? ensureRedirectPathname("/register", redirectPathname)
                  : "/register",
                locale
              )}
              className="font-semibold text-green-700 transition-colors hover:text-green-900"
            >
              {signInFooter.link ?? links.signUp ?? "Sign up"}
            </Link>
          </div>
        </form>
      </div>
    </Form>
  )
}
