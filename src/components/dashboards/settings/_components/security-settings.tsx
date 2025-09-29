"use client"

import * as React from "react"
import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Shield, Key, Smartphone, AlertTriangle, CheckCircle2 } from "lucide-react"
import { changePassword, toggleTwoFactor } from "@/components/dashboards/profile/_lib/actions"
import { changePasswordSchema } from "@/components/dashboards/profile/_lib/validations"
import type { ChangePasswordSchema} from "@/components/dashboards/profile/_lib/validations"

interface SecuritySettingsProps {
  user?: {
    id: string
    isTwoFactorEnable?: boolean
    emailVerified?: Date | null
  }
}

export function SecuritySettings({ user }: SecuritySettingsProps) {
  const [isPending, startTransition] = useTransition()
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(user?.isTwoFactorEnable || false)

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
          toast.success(result.message || "Password updated successfully")
          form.reset()
        } else {
          toast.error(result.message || "Failed to update password")
        }
      } catch (error) {
        console.error("Password change error:", error)
        toast.error("Failed to update password")
      }
    })
  }

  const handleTwoFactorToggle = async (enabled: boolean) => {
    try {
      const result = await toggleTwoFactor({ enabled })
      
      if (result.success) {
        setTwoFactorEnabled(enabled)
        toast.success(result.message || "Two-factor authentication updated successfully")
      } else {
        toast.error(result.message || "Failed to update two-factor authentication")
      }
    } catch (error) {
      console.error("2FA toggle error:", error)
      toast.error("Failed to update two-factor authentication")
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight mb-2">Security</h2>
        <p className="text-muted-foreground">
          Manage your password and two-factor authentication settings
        </p>
      </div>

      {/* Password Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Change Password
          </CardTitle>
          <CardDescription>
            Update your password to keep your account secure
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  placeholder="Enter your current password"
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
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  placeholder="Enter your new password"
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
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="Confirm your new password"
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
              {isPending ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Two-Factor Authentication Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Two-Factor Authentication
          </CardTitle>
          <CardDescription>
            Add an extra layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="font-medium">Enable 2FA</p>
              <p className="text-sm text-muted-foreground">
                Use an authentication app to generate verification codes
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
                Two-factor authentication is enabled for your account.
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
            Account Status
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
                <p className="font-medium">Email Verified</p>
                <p className="text-sm text-muted-foreground">
                  {user?.emailVerified ? "Your email address has been verified" : "Email verification pending"}
                </p>
              </div>
            </div>
            <Badge 
              variant={user?.emailVerified ? "default" : "secondary"}
              className={user?.emailVerified ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}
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
              className={twoFactorEnabled ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}
            >
              {twoFactorEnabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
