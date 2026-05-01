"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { UploadButton } from "@/utils/uploadthing"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import type { Banner } from "@prisma/client"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ColorPicker } from "@/components/ui/color-picker"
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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Icons } from "@/components/icons"
import { Shell } from "@/components/shell"
import { updateBanner } from "../../../_lib/actions"
import { updateBannerSchema } from "../../../_lib/validations"

const formSchema = z.object({
  title: z.string().min(1, "Title is required").max(255),
  description: z.string().max(1000).default(""),
  imageUrl: z.string().optional().nullable(),
  backgroundColor: z.string().optional().nullable(),
  textColor: z.string().optional().nullable(),
  ctaLabel: z.string().max(50).optional().nullable(),
  ctaLink: z.string().optional().nullable(),
  priority: z.coerce.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
})

type FormValues = z.infer<typeof formSchema>

interface EditBannerFormProps {
  banner: Banner
}

export function EditBannerForm({ banner }: EditBannerFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: banner.title,
      description: banner.description ?? "",
      imageUrl: banner.imageUrl ?? null,
      backgroundColor: banner.backgroundColor ?? null,
      textColor: banner.textColor ?? null,
      ctaLabel: banner.ctaLabel ?? null,
      ctaLink: banner.ctaLink ?? null,
      priority: banner.priority,
      isActive: banner.isActive,
    },
  })

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = updateBannerSchema.safeParse({ ...values, id: banner.id })
      if (!result.success) {
        const errors = result.error.flatten().fieldErrors
        for (const [field, messages] of Object.entries(errors)) {
          if (messages && messages.length > 0) {
            form.setError(field as keyof FormValues, { message: messages[0] })
          }
        }
        return
      }

      const { error } = await updateBanner(result.data)
      if (error) {
        toast.error(error)
        return
      }

      toast.success("Banner updated successfully")
      router.push("/dashboards/admin/banners")
    })
  }

  return (
    <Shell className="max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit Banner</h1>
          <p className="text-muted-foreground">Update banner details below.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => router.push("/dashboards/admin/banners")}
        >
          Cancel
        </Button>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Content</CardTitle>
              <CardDescription>
                Set the title and description shown on the banner.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Banner title..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Banner message (1-2 lines)..."
                        className="resize-none"
                        rows={3}
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormDescription>
                      Short text displayed below the title.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Customize the banner look. Colors must be HEX format (#RRGGBB).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <FormField
                control={form.control}
                name="imageUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Background Image URL</FormLabel>
                    <div className="mb-2">
                      <UploadButton
                        endpoint="imageUploader"
                        onClientUploadComplete={(res) => {
                          const uploadedUrl = res?.[0]?.url
                          if (!uploadedUrl) return
                          field.onChange(uploadedUrl)
                          toast.success("Image uploaded")
                        }}
                        onUploadError={(error: Error) => {
                          toast.error(`Upload failed: ${error.message}`)
                        }}
                        appearance={{
                          button:
                            "ut-ready:h-9 ut-ready:px-3 ut-ready:rounded-md ut-ready:border ut-ready:border-input ut-ready:bg-background ut-ready:text-foreground ut-ready:text-sm ut-ready:font-medium ut-ready:hover:bg-accent ut-uploading:opacity-80",
                          allowedContent: "hidden",
                        }}
                        content={{ button: "Upload image" }}
                      />
                    </div>
                    <FormControl>
                      <Input
                        placeholder="https://..."
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormDescription>
                      Optional. If set, overrides background color with the
                      image.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="backgroundColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Background Color</FormLabel>
                      <div className="space-y-2">
                        <ColorPicker
                          value={field.value ?? "#FFFFFF"}
                          onChange={(value) => field.onChange(value)}
                        />
                        <FormControl>
                          <Input
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value)}
                            placeholder="#FFFFFF"
                            className="font-mono"
                            maxLength={7}
                          />
                        </FormControl>
                      </div>
                      <FormDescription>
                        Used when no image is set.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="textColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Text Color</FormLabel>
                      <div className="space-y-2">
                        <ColorPicker
                          value={field.value ?? "#111827"}
                          onChange={(value) => field.onChange(value)}
                        />
                        <FormControl>
                          <Input
                            value={field.value ?? ""}
                            onChange={(e) => field.onChange(e.target.value)}
                            placeholder="#111827"
                            className="font-mono"
                            maxLength={7}
                          />
                        </FormControl>
                      </div>
                      <FormDescription>
                        Override auto-detected text color.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Call to Action</CardTitle>
              <CardDescription>
                Optional button displayed on the banner.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="ctaLabel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CTA Label</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Learn More"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="ctaLink"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CTA Link</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://..."
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} />
                    </FormControl>
                    <FormDescription>
                      Higher priority banners appear first.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Active</FormLabel>
                      <FormDescription>
                        Only active banners appear in the seller carousel.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/dashboards/admin/banners")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && (
                <Icons.spinner
                  className="mr-2 size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              Update Banner
            </Button>
          </div>
        </form>
      </Form>
    </Shell>
  )
}
