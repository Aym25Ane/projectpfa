"use client"

import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import {
  CheckCircle2,
  Key,
  Loader2,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react"

import type { DeliveryCompanyWithRelations } from "../../../types"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  getDeliveryCompanyCredentials,
  testGlogCredentials,
  testOzoneCredentials,
  updateDeliveryCompanyCredentials,
} from "../../../_lib/delivery-actions"

// ============ Schema per company type ============

const ozoneFormSchema = z.object({
  customerId: z.string().min(1, "Customer ID is required"),
  apiKey: z.string().min(1, "API Key is required"),
})

const glogFormSchema = z.object({
  specialToken: z.string().min(1, "Special Token is required"),
})

type OzoneFormValues = z.infer<typeof ozoneFormSchema>
type GlogFormValues = z.infer<typeof glogFormSchema>

// ============ Helpers ============

function isGlogCompany(code: string): boolean {
  return code.toUpperCase() === "GLOG"
}

// ============ Component ============

interface ApiSettingsFormProps {
  company: DeliveryCompanyWithRelations
}

export function ApiSettingsForm({ company }: ApiSettingsFormProps) {
  const isGlog = isGlogCompany(company.code)

  if (isGlog) {
    return <GlogApiSettingsForm company={company} />
  }

  return <OzoneApiSettingsForm company={company} />
}

// ============ Ozone Form ============

function OzoneApiSettingsForm({
  company,
}: {
  company: DeliveryCompanyWithRelations
}) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [isTesting, setIsTesting] = React.useState(false)
  const [testResult, setTestResult] = React.useState<{
    success: boolean
    message: string
  } | null>(null)
  const [existingCredentials, setExistingCredentials] = React.useState<{
    hasCredentials: boolean
    customerId?: string
    apiKeyMasked?: string
  } | null>(null)

  const form = useForm<OzoneFormValues>({
    resolver: zodResolver(ozoneFormSchema),
    defaultValues: {
      customerId: "",
      apiKey: "",
    },
  })

  React.useEffect(() => {
    async function loadCredentials() {
      const result = await getDeliveryCompanyCredentials(company.id)
      if (result.success && result.data) {
        setExistingCredentials(result.data)
        if (result.data.customerId) {
          form.setValue("customerId", result.data.customerId)
        }
      }
    }
    loadCredentials()
  }, [company.id, form])

  async function onSubmit(values: OzoneFormValues) {
    setIsLoading(true)
    setTestResult(null)

    try {
      const result = await updateDeliveryCompanyCredentials({
        companyId: company.id,
        customerId: values.customerId,
        apiKey: values.apiKey,
      })

      if (result.success) {
        toast.success("Credentials saved successfully")
        const credResult = await getDeliveryCompanyCredentials(company.id)
        if (credResult.success && credResult.data) {
          setExistingCredentials(credResult.data)
        }
        form.setValue("apiKey", "")
      } else {
        toast.error(result.error || "Failed to save credentials")
      }
    } catch (_error) {
      toast.error("An error occurred while saving credentials")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleTestCredentials() {
    const customerId = form.getValues("customerId")
    const apiKey = form.getValues("apiKey")

    if (!customerId || !apiKey) {
      setTestResult({
        success: false,
        message: "Please enter both Customer ID and API Key to test",
      })
      return
    }

    setIsTesting(true)
    setTestResult(null)

    try {
      const result = await testOzoneCredentials({ customerId, apiKey })

      setTestResult(
        result.success
          ? {
              success: true,
              message: "Connection successful! Credentials are valid.",
            }
          : {
              success: false,
              message:
                result.error ||
                "Connection failed. Please check your credentials.",
            }
      )
    } catch (_error) {
      setTestResult({
        success: false,
        message: "An error occurred while testing credentials",
      })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Server className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>Ozone Express API Settings</CardTitle>
              <CardDescription>
                Configure API credentials for {company.name} to enable automatic
                order submission
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>Secure Storage</AlertTitle>
            <AlertDescription>
              API credentials are stored securely in the database. The API key is
              never displayed in full after being saved.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Current Status */}
      {existingCredentials && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Current Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            {existingCredentials.hasCredentials ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="bg-green-600">
                    <CheckCircle2 className="mr-1 h-3 w-3" />
                    Configured
                  </Badge>
                </div>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Customer ID:</span>
                    <span className="font-mono font-medium">
                      {existingCredentials.customerId}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">API Key:</span>
                    <span className="font-mono font-medium">
                      {existingCredentials.apiKeyMasked}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  <XCircle className="mr-1 h-3 w-3" />
                  Not Configured
                </Badge>
                <span className="text-sm text-muted-foreground">
                  Enter your Ozone Express credentials below
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Credentials Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {existingCredentials?.hasCredentials
              ? "Update Credentials"
              : "Enter Credentials"}
          </CardTitle>
          <CardDescription>
            Get your API credentials from the Ozone Express client portal
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="customerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer ID</FormLabel>
                    <FormControl>
                      <Input placeholder="12345" {...field} />
                    </FormControl>
                    <FormDescription>
                      Your unique customer identifier from Ozone Express
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="apiKey"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>API Key</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Key className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          type="password"
                          placeholder={
                            existingCredentials?.hasCredentials
                              ? "Enter new API key to update"
                              : "Enter your API key"
                          }
                          className="pl-9"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormDescription>
                      Your secret API key for authentication
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Test Result */}
              {testResult && (
                <Alert variant={testResult.success ? "default" : "destructive"}>
                  {testResult.success ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <AlertTitle>
                    {testResult.success ? "Success" : "Test Failed"}
                  </AlertTitle>
                  <AlertDescription>{testResult.message}</AlertDescription>
                </Alert>
              )}

              <Separator />

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestCredentials}
                  disabled={isTesting || isLoading}
                >
                  {isTesting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Test Connection
                </Button>
                <Button type="submit" disabled={isLoading || isTesting}>
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Credentials
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Help Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Need Help?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h4 className="font-medium text-foreground mb-1">
              Where to find your credentials:
            </h4>
            <ol className="list-decimal list-inside space-y-1 ml-2">
              <li>
                Log in to the{" "}
                <a
                  href="https://client.ozoneexpress.ma"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  Ozone Express Client Portal
                </a>
              </li>
              <li>Navigate to Settings → API Integration</li>
              <li>Copy your Customer ID and API Key</li>
            </ol>
          </div>
          <div>
            <h4 className="font-medium text-foreground mb-1">
              What happens after configuration:
            </h4>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>
                Orders will be automatically sent to Ozone when you click
                &quot;Send to Delivery&quot;
              </li>
              <li>
                Tracking numbers will be generated and stored automatically
              </li>
              <li>Status updates will be synced via webhook (if configured)</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ============ G-LOG Form ============

function GlogApiSettingsForm({
  company,
}: {
  company: DeliveryCompanyWithRelations
}) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [isTesting, setIsTesting] = React.useState(false)
  const [testResult, setTestResult] = React.useState<{
    success: boolean
    message: string
  } | null>(null)
  const [existingCredentials, setExistingCredentials] = React.useState<{
    hasCredentials: boolean
    specialTokenMasked?: string
  } | null>(null)

  const form = useForm<GlogFormValues>({
    resolver: zodResolver(glogFormSchema),
    defaultValues: {
      specialToken: "",
    },
  })

  React.useEffect(() => {
    async function loadCredentials() {
      const result = await getDeliveryCompanyCredentials(company.id)
      if (result.success && result.data) {
        setExistingCredentials(result.data)
      }
    }
    loadCredentials()
  }, [company.id])

  async function onSubmit(values: GlogFormValues) {
    setIsLoading(true)
    setTestResult(null)

    try {
      const result = await updateDeliveryCompanyCredentials({
        companyId: company.id,
        specialToken: values.specialToken,
      })

      if (result.success) {
        toast.success("Token saved successfully")
        const credResult = await getDeliveryCompanyCredentials(company.id)
        if (credResult.success && credResult.data) {
          setExistingCredentials(credResult.data)
        }
        form.setValue("specialToken", "")
      } else {
        toast.error(result.error || "Failed to save token")
      }
    } catch (_error) {
      toast.error("An error occurred while saving the token")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleTestCredentials() {
    const specialToken = form.getValues("specialToken")

    if (!specialToken) {
      setTestResult({
        success: false,
        message: "Please enter the Special Token to test",
      })
      return
    }

    setIsTesting(true)
    setTestResult(null)

    try {
      const result = await testGlogCredentials({ specialToken })

      setTestResult(
        result.success
          ? {
              success: true,
              message:
                "Connection successful! Token is valid and G-LOG API is reachable.",
            }
          : {
              success: false,
              message:
                result.error ||
                "Connection failed. Please check your token.",
            }
      )
    } catch (_error) {
      setTestResult({
        success: false,
        message: "An error occurred while testing the token",
      })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Server className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>G-LOG API Settings</CardTitle>
              <CardDescription>
                Configure the Special Token for {company.name} to enable
                automatic order submission
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>Secure Storage</AlertTitle>
            <AlertDescription>
              Your Special Token is stored securely in the database. It is never
              displayed in full after being saved. If the token changes, you can
              update it here without redeploying.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Current Status */}
      {existingCredentials && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Current Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            {existingCredentials.hasCredentials ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="bg-green-600">
                    <CheckCircle2 className="mr-1 h-3 w-3" />
                    Configured
                  </Badge>
                </div>
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Special Token:</span>
                    <span className="font-mono font-medium">
                      {existingCredentials.specialTokenMasked}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  <XCircle className="mr-1 h-3 w-3" />
                  Not Configured
                </Badge>
                <span className="text-sm text-muted-foreground">
                  Enter your G-LOG Special Token below
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Credentials Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {existingCredentials?.hasCredentials
              ? "Update Token"
              : "Enter Token"}
          </CardTitle>
          <CardDescription>
            Get your Special Token from the G-LOG platform
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="specialToken"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Special Token</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Key className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          type="password"
                          placeholder={
                            existingCredentials?.hasCredentials
                              ? "Enter new token to update"
                              : "Enter your G-LOG Special Token"
                          }
                          className="pl-9"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormDescription>
                      Your G-LOG API authentication token (Special-Token header
                      value)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Test Result */}
              {testResult && (
                <Alert variant={testResult.success ? "default" : "destructive"}>
                  {testResult.success ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <AlertTitle>
                    {testResult.success ? "Success" : "Test Failed"}
                  </AlertTitle>
                  <AlertDescription>{testResult.message}</AlertDescription>
                </Alert>
              )}

              <Separator />

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleTestCredentials}
                  disabled={isTesting || isLoading}
                >
                  {isTesting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Test Connection
                </Button>
                <Button type="submit" disabled={isLoading || isTesting}>
                  {isLoading && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Token
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Help Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Need Help?</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <div>
            <h4 className="font-medium text-foreground mb-1">
              Where to find your token:
            </h4>
            <ol className="list-decimal list-inside space-y-1 ml-2">
              <li>
                Log in to the{" "}
                <a
                  href="https://app.glog.ma"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  G-LOG Platform
                </a>
              </li>
              <li>Navigate to your account / API settings</li>
              <li>Copy your Special Token</li>
            </ol>
          </div>
          <div>
            <h4 className="font-medium text-foreground mb-1">
              What happens after configuration:
            </h4>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>
                Orders will be automatically sent to G-LOG when you click
                &quot;Send to Delivery&quot;
              </li>
              <li>
                Tracking codes (code_suivi) will be stored automatically
              </li>
              <li>Status updates will be synced via webhook</li>
            </ul>
          </div>
          <div>
            <h4 className="font-medium text-foreground mb-1">
              If your token changes:
            </h4>
            <p className="ml-2">
              Simply paste the new token above and click &quot;Save Token&quot;.
              No redeployment is needed — the change takes effect immediately.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
