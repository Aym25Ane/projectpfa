"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import {
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Save,
} from "lucide-react"

import type { WhatsAppConfigData } from "../_lib/queries"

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { saveWhatsAppConfig, testWhatsAppConnection } from "../_lib/actions"

// =============================================================================
// Schema
// =============================================================================

const formSchema = z.object({
  provider: z.enum(["wasender", "meta"]),
  isActive: z.boolean(),

  // WasenderAPI
  wasenderApiKey: z.string().optional(),
  wasenderDefaultDevice: z.string().optional(),
  wasenderWebhookSecret: z.string().optional(),
  wasenderApiBaseUrl: z.string().url().optional().or(z.literal("")),

  // Meta Cloud API
  metaApiToken: z.string().optional(),
  metaPhoneNumberId: z.string().optional(),
  metaBusinessAccountId: z.string().optional(),
  metaAppSecret: z.string().optional(),
  metaVerifyToken: z.string().optional(),

  // Rate limiting
  minDelayMs: z.coerce.number().min(1000).max(60000),
  maxDelayMs: z.coerce.number().min(1000).max(120000),
  rateLimitPerMinute: z.coerce.number().min(1).max(60),

  // Compliance
  maxMessagesPerDay: z.coerce.number().min(1).max(10000),
  maxHoursPerDay: z.coerce.number().min(1).max(24),
  maxConsecutiveDays: z.coerce.number().min(1).max(30),
  targetResponseRate: z.coerce.number().min(0).max(100),

  // Webhook
  webhookUrl: z.string().url().optional().or(z.literal("")),
})

type FormValues = z.infer<typeof formSchema>

// =============================================================================
// Component
// =============================================================================

interface WhatsAppConfigFormProps {
  config: WhatsAppConfigData | null
}

export function WhatsAppConfigForm({ config }: WhatsAppConfigFormProps) {
  const [isPending, startTransition] = useTransition()
  const [isTesting, setIsTesting] = useState(false)
  const [showSecrets, setShowSecrets] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      provider: config?.provider ?? "wasender",
      isActive: config?.isActive ?? false,

      wasenderApiKey: config?.wasenderApiKey ?? "",
      wasenderDefaultDevice: config?.wasenderDefaultDevice ?? "",
      wasenderWebhookSecret: config?.wasenderWebhookSecret ?? "",
      wasenderApiBaseUrl:
        config?.wasenderApiBaseUrl ?? "https://api.wasenderapi.com/api/v1",

      metaApiToken: config?.metaApiToken ?? "",
      metaPhoneNumberId: config?.metaPhoneNumberId ?? "",
      metaBusinessAccountId: config?.metaBusinessAccountId ?? "",
      metaAppSecret: config?.metaAppSecret ?? "",
      metaVerifyToken: config?.metaVerifyToken ?? "",

      minDelayMs: config?.minDelayMs ?? 5000,
      maxDelayMs: config?.maxDelayMs ?? 10000,
      rateLimitPerMinute: config?.rateLimitPerMinute ?? 12,

      maxMessagesPerDay: config?.maxMessagesPerDay ?? 1000,
      maxHoursPerDay: config?.maxHoursPerDay ?? 6,
      maxConsecutiveDays: config?.maxConsecutiveDays ?? 3,
      targetResponseRate: config?.targetResponseRate ?? 30,

      webhookUrl: config?.webhookUrl ?? "",
    },
  })

  const selectedProvider = form.watch("provider")

  async function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = await saveWhatsAppConfig({
        ...values,
        wasenderApiBaseUrl: values.wasenderApiBaseUrl || null,
        webhookUrl: values.webhookUrl || null,
      })

      if (result.success) {
        toast.success("Configuration saved successfully")
      } else {
        toast.error(result.error || "Failed to save configuration")
      }
    })
  }

  async function handleTestConnection() {
    setIsTesting(true)
    try {
      const result = await testWhatsAppConnection()

      if (result.success) {
        toast.success("Connection test successful!", {
          description: `Provider: ${result.data?.provider}`,
        })
      } else {
        toast.error("Connection test failed", {
          description: result.error,
        })
      }
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Main Settings Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Provider Configuration</CardTitle>
                <CardDescription>
                  Select and configure your WhatsApp messaging provider
                </CardDescription>
              </div>
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormLabel className="text-sm">Active</FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Provider Selection */}
            <FormField
              control={form.control}
              name="provider"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Provider</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select provider" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="wasender">
                        WasenderAPI (Unofficial)
                      </SelectItem>
                      <SelectItem value="meta">
                        Meta WhatsApp Business Cloud API
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {selectedProvider === "wasender"
                      ? "Uses WasenderAPI for WhatsApp messaging. Requires API key."
                      : "Uses official Meta Cloud API. Requires Facebook Business account."}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Separator />

            {/* Provider-specific settings */}
            <Tabs value={selectedProvider} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger
                  value="wasender"
                  disabled={selectedProvider !== "wasender"}
                >
                  WasenderAPI
                </TabsTrigger>
                <TabsTrigger
                  value="meta"
                  disabled={selectedProvider !== "meta"}
                >
                  Meta Cloud API
                </TabsTrigger>
              </TabsList>

              {/* WasenderAPI Settings */}
              <TabsContent value="wasender" className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">API Credentials</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowSecrets(!showSecrets)}
                  >
                    {showSecrets ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                    <span className="ml-2">
                      {showSecrets ? "Hide" : "Show"} secrets
                    </span>
                  </Button>
                </div>

                <FormField
                  control={form.control}
                  name="wasenderApiKey"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>API Key</FormLabel>
                      <FormControl>
                        <Input
                          type={showSecrets ? "text" : "password"}
                          placeholder="Enter your WasenderAPI key"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Get your API key from{" "}
                        <a
                          href="https://wasenderapi.com/dashboard"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline"
                        >
                          WasenderAPI Dashboard
                        </a>
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="wasenderWebhookSecret"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Webhook Secret</FormLabel>
                      <FormControl>
                        <Input
                          type={showSecrets ? "text" : "password"}
                          placeholder="Enter webhook secret for signature verification"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Used to verify incoming webhook requests
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="wasenderDefaultDevice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Default Device ID (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Leave empty to use default device"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Specify a device ID if you have multiple WhatsApp
                        numbers
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="wasenderApiBaseUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>API Base URL</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://api.wasenderapi.com/api/v1"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Override the default API URL (usually not needed)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>

              {/* Meta Cloud API Settings */}
              <TabsContent value="meta" className="space-y-4 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">API Credentials</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowSecrets(!showSecrets)}
                  >
                    {showSecrets ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                    <span className="ml-2">
                      {showSecrets ? "Hide" : "Show"} secrets
                    </span>
                  </Button>
                </div>

                <FormField
                  control={form.control}
                  name="metaApiToken"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Access Token</FormLabel>
                      <FormControl>
                        <Input
                          type={showSecrets ? "text" : "password"}
                          placeholder="Enter your Meta access token"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="metaPhoneNumberId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number ID</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="WhatsApp Business phone number ID"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="metaBusinessAccountId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Account ID</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="WhatsApp Business Account ID"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="metaAppSecret"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>App Secret</FormLabel>
                      <FormControl>
                        <Input
                          type={showSecrets ? "text" : "password"}
                          placeholder="Facebook App Secret"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="metaVerifyToken"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Verify Token</FormLabel>
                      <FormControl>
                        <Input
                          type={showSecrets ? "text" : "password"}
                          placeholder="Webhook verification token"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Rate Limiting Card */}
        <Card>
          <CardHeader>
            <CardTitle>Rate Limiting</CardTitle>
            <CardDescription>
              Control message sending speed to avoid rate limits and bans
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="minDelayMs"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Min Delay (ms)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormDescription>
                      Minimum wait between messages
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxDelayMs"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max Delay (ms)</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormDescription>
                      Maximum wait (for randomization)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="rateLimitPerMinute"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Messages/Minute</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormDescription>Max messages per minute</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        {/* Compliance Card */}
        <Card>
          <CardHeader>
            <CardTitle>Compliance Settings</CardTitle>
            <CardDescription>
              Limits to prevent account flagging based on WhatsApp best
              practices
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FormField
                control={form.control}
                name="maxMessagesPerDay"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max Messages/Day</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxHoursPerDay"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Active Hours/Day</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={24} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxConsecutiveDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Consecutive Days</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={30} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="targetResponseRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Target Response Rate (%)</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} max={100} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handleTestConnection}
            disabled={isTesting || isPending}
          >
            {isTesting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Test Connection
          </Button>

          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save Configuration
          </Button>
        </div>
      </form>
    </Form>
  )
}
