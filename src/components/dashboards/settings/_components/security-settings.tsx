"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import {
  AlertTriangle,
  CheckCircle2,
  Key,
  Shield,
  Smartphone,
} from "lucide-react"

import type { ChangePasswordSchema } from "@/components/dashboards/profile/_lib/validations"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  changePassword,
  toggleTwoFactor,
} from "@/components/dashboards/profile/_lib/actions"
import { changePasswordSchema } from "@/components/dashboards/profile/_lib/validations"

interface SecuritySettingsProps {
  user?: {
    id: string
    isTwoFactorEnable?: boolean
    emailVerified?: Date | null
  }
  dictionary: any
  locale: string
}

export function SecuritySettings({
  user,
  dictionary,
  locale: _locale,
}: SecuritySettingsProps) {
  const [isPending, startTransition] = useTransition()
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(
    user?.isTwoFactorEnable || false
  )

  // Sync local state with user prop changes (important for cache updates)
  React.useEffect(() => {
    setTwoFactorEnabled(user?.isTwoFactorEnable || false)
  }, [user?.isTwoFactorEnable])

  const form = useForm<ChangePasswordSchema>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  })

  const onSubmit = async (data: ChangePasswordSchema) => {
    startTransition(async () => {
      try {
        const result = await changePassword(data)

        if (result.success) {
          toast.success(
            result.message || dictionary.toasts.passwordUpdateSuccess
          )
          form.reset()
        } else {
          toast.error(result.message || dictionary.toasts.passwordUpdateFailed)
        }
      } catch (error) {
        console.error("Password change error:", error)
        toast.error(dictionary.toasts.passwordUpdateFailed)
      }
    })
  }

  const handleTwoFactorToggle = async (enabled: boolean) => {
    try {
      const result = await toggleTwoFactor({ enabled })

      if (result.success) {
        setTwoFactorEnabled(enabled)
        toast.success(
          result.message || dictionary.toasts.twoFactorUpdateSuccess
        )
      } else {
        toast.error(result.message || dictionary.toasts.twoFactorUpdateFailed)
      }
    } catch (error) {
      console.error("2FA toggle error:", error)
      toast.error(dictionary.toasts.twoFactorUpdateFailed)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">
          {dictionary.title}
        </h2>
        <p className="text-muted-foreground">{dictionary.description}</p>
      </div>

      {/* Password Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            {dictionary.changePassword.title}
          </CardTitle>
          <CardDescription>
            {dictionary.changePassword.description}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="currentPassword">
                  {dictionary.changePassword.currentPassword.label}
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  placeholder={
                    dictionary.changePassword.currentPassword.placeholder
                  }
                  {...form.register("currentPassword")}
                  className="mt-1"
                />
                {form.formState.errors.currentPassword && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.currentPassword.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="newPassword">
                  {dictionary.changePassword.newPassword.label}
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  placeholder={
                    dictionary.changePassword.newPassword.placeholder
                  }
                  {...form.register("newPassword")}
                  className="mt-1"
                />
                {form.formState.errors.newPassword && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.newPassword.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="confirmPassword">
                  {dictionary.changePassword.confirmPassword.label}
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder={
                    dictionary.changePassword.confirmPassword.placeholder
                  }
                  {...form.register("confirmPassword")}
                  className="mt-1"
                />
                {form.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-600 mt-1">
                    {form.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <Button type="submit" disabled={isPending}>
              {isPending
                ? dictionary.changePassword.actions.updating
                : dictionary.changePassword.actions.update}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Two-Factor Authentication Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            {dictionary.twoFactor.title}
          </CardTitle>
          <CardDescription>{dictionary.twoFactor.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="font-medium">
                {twoFactorEnabled
                  ? dictionary.twoFactor.actions.disable
                  : dictionary.twoFactor.actions.enable}
              </p>
              <p className="text-sm text-muted-foreground">
                {twoFactorEnabled
                  ? dictionary.twoFactor.disableDescription
                  : dictionary.twoFactor.enableDescription}
              </p>
            </div>
            <Switch
              checked={twoFactorEnabled}
              onCheckedChange={handleTwoFactorToggle}
            />
          </div>

          {twoFactorEnabled && (
            <Alert>
              <Shield className="h-4 w-4" />
              <AlertDescription>
                {dictionary.twoFactor.status.enabled}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Account Status Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {dictionary.emailVerification.title}
          </CardTitle>
          <CardDescription>
            View your account security status and verification
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              {user?.emailVerified ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-yellow-600" />
              )}
              <div>
                <p className="font-medium">
                  {dictionary.emailVerification.title}
                </p>
                <p className="text-sm text-muted-foreground">
                  {user?.emailVerified
                    ? dictionary.emailVerification.verified
                    : dictionary.emailVerification.notVerified}
                </p>
              </div>
            </div>
            <Badge
              variant={user?.emailVerified ? "default" : "secondary"}
              className={
                user?.emailVerified
                  ? "bg-green-100 text-green-800"
                  : "bg-yellow-100 text-yellow-800"
              }
            >
              {user?.emailVerified ? "Verified" : "Pending"}
            </Badge>
          </div>

          <div className="flex items-center justify-between py-2">
            <div className="flex items-center gap-3">
              {twoFactorEnabled ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-yellow-600" />
              )}
              <div>
                <p className="font-medium">Two-Factor Authentication</p>
                <p className="text-sm text-muted-foreground">
                  {twoFactorEnabled ? "2FA is enabled" : "2FA is not enabled"}
                </p>
              </div>
            </div>
            <Badge
              variant={twoFactorEnabled ? "default" : "secondary"}
              className={
                twoFactorEnabled
                  ? "bg-green-100 text-green-800"
                  : "bg-yellow-100 text-yellow-800"
              }
            >
              {twoFactorEnabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
