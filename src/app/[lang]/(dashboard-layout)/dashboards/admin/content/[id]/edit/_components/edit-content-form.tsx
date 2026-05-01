"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { UploadButton } from "@/utils/uploadthing"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import type { ContentWithAuthor } from "../../../types"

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Icons } from "@/components/icons"
import { Shell } from "@/components/shell"
import { updateContent } from "../../../_lib/actions"
import { updateContentSchema } from "../../../_lib/validations"

const RichTextEditor = dynamic(() => import("@/components/rich-text-editor"), {
  ssr: false,
  loading: () => (
    <div className="h-[500px] animate-pulse rounded-md border bg-muted" />
  ),
})

const formSchema = z.object({
  type: z.enum(["ANNOUNCEMENT", "EDUCATIONAL_POST", "VIDEO_TUTORIAL"], {
    required_error: "Content type is required",
  }),
  title: z.string().min(1, "Title is required").max(255, "Title is too long"),
  summary: z.string().max(500, "Summary is too long").optional().nullable(),
  body: z.string().optional().nullable(),
  videoUrl: z.string().optional().nullable(),
  coverImage: z.string().optional().nullable(),
  backgroundColor: z.string().optional().nullable(),
  isPinned: z.boolean().default(false),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
})

type FormValues = z.infer<typeof formSchema>

interface EditContentFormProps {
  content: ContentWithAuthor
}

export function EditContentForm({ content }: EditContentFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: content.type as FormValues["type"],
      title: content.title,
      summary: content.summary ?? "",
      body: content.body ?? "",
      videoUrl: content.videoUrl ?? null,
      coverImage: content.coverImage ?? null,
      backgroundColor: content.backgroundColor ?? null,
      isPinned: content.isPinned,
      status: content.status as FormValues["status"],
    },
  })

  const contentType = form.watch("type")

  function onSubmit(values: FormValues) {
    startTransition(async () => {
      const result = updateContentSchema.safeParse({
        ...values,
        id: content.id,
      })
      if (!result.success) {
        const errors = result.error.flatten().fieldErrors
        for (const [field, messages] of Object.entries(errors)) {
          if (messages && messages.length > 0) {
            form.setError(field as keyof FormValues, {
              message: messages[0],
            })
          }
        }
        return
      }

      const { error } = await updateContent(result.data)

      if (error) {
        toast.error(error)
        return
      }

      toast.success("Content updated successfully")
      router.push("/dashboards/admin/content")
    })
  }

  return (
    <Shell className="max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit Content</h1>
          <p className="text-muted-foreground">
            Update the content details below.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => router.push("/dashboards/admin/content")}
        >
          Cancel
        </Button>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
              <CardDescription>
                Set the content type, title, and summary.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Content Type</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="ANNOUNCEMENT">
                            Announcement
                          </SelectItem>
                          <SelectItem value="EDUCATIONAL_POST">
                            Educational Post
                          </SelectItem>
                          <SelectItem value="VIDEO_TUTORIAL">
                            Video Tutorial
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="DRAFT">Draft</SelectItem>
                          <SelectItem value="PUBLISHED">Published</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Content title..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Summary</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Brief summary for the feed card..."
                        className="resize-none"
                        rows={3}
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormDescription>
                      Optional short excerpt displayed in the feed.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Body / Rich Text */}
          {(contentType === "ANNOUNCEMENT" ||
            contentType === "EDUCATIONAL_POST") && (
            <Card>
              <CardHeader>
                <CardTitle>Content Body</CardTitle>
                <CardDescription>
                  Write the full content using the rich text editor.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="body"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <RichTextEditor
                          value={field.value ?? ""}
                          onChange={(value) => field.onChange(value)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          )}

          {/* Video URL */}
          {contentType === "VIDEO_TUTORIAL" && (
            <Card>
              <CardHeader>
                <CardTitle>Video</CardTitle>
                <CardDescription>
                  Provide a YouTube or Vimeo URL to embed.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="videoUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Video URL</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="https://www.youtube.com/watch?v=... or https://vimeo.com/..."
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormDescription>
                        Only YouTube and Vimeo URLs are supported.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          )}

          {/* Cover Image */}
          <Card>
            <CardHeader>
              <CardTitle>Cover Image</CardTitle>
              <CardDescription>
                Optional thumbnail or cover image URL.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="coverImage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Image URL</FormLabel>
                    <div className="mb-2">
                      <UploadButton
                        endpoint="imageUploader"
                        onClientUploadComplete={(res) => {
                          const uploadedUrl = res?.[0]?.url
                          if (!uploadedUrl) return
                          field.onChange(uploadedUrl)
                          toast.success("Cover image uploaded")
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
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Card Styling</CardTitle>
              <CardDescription>
                Optional visual settings for seller content cards.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <FormField
                control={form.control}
                name="backgroundColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Background Color (HEX)</FormLabel>
                    <div className="space-y-2">
                      <ColorPicker
                        value={field.value ?? "#F8FAFC"}
                        onChange={(value) => field.onChange(value)}
                      />
                      <FormControl>
                        <Input
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value)}
                          placeholder="#F8FAFC"
                          className="font-mono"
                          maxLength={7}
                        />
                      </FormControl>
                    </div>
                    <FormDescription>
                      Leave empty to use the default seller card background.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="isPinned"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Pin Content</FormLabel>
                      <FormDescription>
                        Pinned content appears at the top of the seller feed.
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

          {/* Submit */}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/dashboards/admin/content")}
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
              Update Content
            </Button>
          </div>
        </form>
      </Form>
    </Shell>
  )
}
