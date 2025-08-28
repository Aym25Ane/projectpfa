"use client"

import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { signIn, getSession } from "next-auth/react"
import { useForm } from "react-hook-form"

import type { LocaleType, SignInFormType } from "@/types"

import { SignInSchema } from "@/schemas/sign-in-schema"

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
import { SeparatorWithText } from "@/components/ui/separator"
import { OAuthLinks } from "./oauth-links"
import { useState } from "react"

export function SignInForm() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [, setIsSubmitting] = useState(false)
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
  const { isSubmitting } = form.formState
  const isDisabled = isSubmitting // Disable button if form is submitting

  const onSubmit = async (data: SignInFormType) => {
    setIsSubmitting(true)
    console.log(`[SIGN-IN] Attempting sign-in for email: ${data.email}`)
    
    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false, // Prevent automatic redirect to handle it manually
      })

      console.log(`[SIGN-IN] SignIn result:`, result)

      if (result?.error) {
        console.log(`[SIGN-IN] Sign-in failed with error: ${result.error}`)
        toast({
          title: "Sign-in failed",
          description: result.error,
          variant: "destructive",
        })
      } else {
        console.log(`[SIGN-IN] Sign-in successful`)
        
        // Get the updated session to check dashboard permissions
        const session = await getSession()
        console.log(`[SIGN-IN] Session after sign-in:`, session)
        
        // Handle successful sign-in with role-based redirect
        const callbackUrl = searchParams.get("callbackUrl")
        const redirectTo = searchParams.get("redirectTo")
        let redirectPath = "/en/dashboards/admin/analytics" // Default fallback
        
        console.log(`[SIGN-IN] CallbackUrl: ${callbackUrl}, RedirectTo: ${redirectTo}`)
        
        // Get user's dashboard permissions from session
        const dashboards = session && 'dashboards' in session ? 
          (session as any).dashboards as { admin?: boolean; seller?: boolean; warehouse?: boolean } : 
          null
        
        console.log(`[SIGN-IN] User dashboard permissions:`, dashboards)
        
        // Check if callback URL is valid for this user's permissions
        let isCallbackUrlValid = false
        if (callbackUrl && dashboards) {
          if (callbackUrl.includes('/dashboards/admin/') && dashboards.admin) {
            isCallbackUrlValid = true
          } else if (callbackUrl.includes('/dashboards/warehouse/') && dashboards.warehouse) {
            isCallbackUrlValid = true
          } else if (callbackUrl.includes('/dashboards/seller/') && dashboards.seller) {
            isCallbackUrlValid = true
          } else if (!callbackUrl.includes('/dashboards/')) {
            // Non-dashboard URLs are generally safe to redirect to
            isCallbackUrlValid = true
          }
        }
        
        console.log(`[SIGN-IN] Is callback URL valid for user: ${isCallbackUrlValid}`)
        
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
            redirectPath = ensureLocalizedPathname("/dashboards/admin/analytics", params.lang as LocaleType)
          } else if (dashboards.warehouse) {
            redirectPath = ensureLocalizedPathname("/dashboards/warehouse", params.lang as LocaleType)
          } else if (dashboards.seller) {
            redirectPath = ensureLocalizedPathname("/dashboards/seller", params.lang as LocaleType)
          } else {
            // No dashboard permissions - redirect to a safe page
            redirectPath = ensureLocalizedPathname("/", params.lang as LocaleType)
            toast({
              title: "Access Limited",
              description: "You don't have access to any dashboard. Please contact an administrator.",
              variant: "destructive",
            })
          }
        }
        
        console.log(`[SIGN-IN] Final redirect path: ${redirectPath}`)
        
        // Force redirect using window.location for production compatibility
        if (typeof window !== 'undefined') {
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
      toast({
        title: "Sign-in failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      })
      console.error("Sign-in error:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-6">
        <div className="grid grow gap-2">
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
                  <FormLabel>Password</FormLabel>
                  <Link
                    href={ensureLocalizedPathname(
                      // Include redirect pathname if available, otherwise default to "/forgot-password"
                      redirectPathname
                        ? ensureRedirectPathname(
                            "/forgot-password",
                            redirectPathname
                          )
                        : "/forgot-password",
                      locale
                    )}
                    className="ms-auto inline-block text-sm underline"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <ButtonLoading isLoading={isSubmitting} disabled={isDisabled}>
          Sign In with Email
        </ButtonLoading>
        <div className="-mt-4 text-center text-sm">
          Don&apos;t have an account?{" "}
          <Link
            href={ensureLocalizedPathname(
              // Include redirect pathname if available, otherwise default to "/register"
              redirectPathname
                ? ensureRedirectPathname("/register", redirectPathname)
                : "/register",
              locale
            )}
            className="underline"
          >
            Sign up
          </Link>
        </div>
        <SeparatorWithText>Or continue with</SeparatorWithText>
        <OAuthLinks />
      </form>
    </Form>
  )
}
