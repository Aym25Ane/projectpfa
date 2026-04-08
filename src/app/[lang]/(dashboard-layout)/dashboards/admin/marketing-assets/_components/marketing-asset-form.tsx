"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { AssetType } from "@prisma/client"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Loader2, X } from "lucide-react"

import type {
  CreateMarketingAssetSchema,
  UpdateMarketingAssetSchema,
} from "../_lib/validations"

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
import { createMarketingAsset, updateMarketingAsset } from "../_lib/actions"
import {
  createMarketingAssetSchema,
  updateMarketingAssetSchema,
} from "../_lib/validations"
import { CroppableImageUpload } from "./croppable-image-upload"

type FormShape = {
  id?: string
  title: string
  description: string | null
  type: AssetType
  isActive: boolean
  url: string
  thumbnailUrl: string | null
  tagIds: string[]
}

interface MarketingAssetFormProps {
  mode: "create" | "edit"
  dictionary: any
  initialValues?: FormShape
  onClose?: () => void
}

export function MarketingAssetForm({
  mode,
  dictionary,
  initialValues,
  onClose,
}: MarketingAssetFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const form = useForm<FormShape>({
    resolver: zodResolver(
      mode === "create"
        ? createMarketingAssetSchema
        : updateMarketingAssetSchema
    ),
    defaultValues: initialValues ?? {
      title: "",
      description: "",
      type: AssetType.IMAGE,
      isActive: true,
      url: "",
      thumbnailUrl: null,
      tagIds: [],
    },
  })

  const type = form.watch("type")
  const url = form.watch("url")

  function onSubmit(values: FormShape) {
    startTransition(async () => {
      let result
      if (mode === "create") {
        const parsed = createMarketingAssetSchema.safeParse(values)
        if (!parsed.success) {
          parsed.error.issues.forEach((issue) => {
            const field = issue.path[0]
            if (typeof field === "string") {
              form.setError(field as keyof FormShape, {
                message: issue.message,
              })
            }
          })
          return
        }

        result = await createMarketingAsset(
          parsed.data as CreateMarketingAssetSchema
        )
      } else {
        const parsed = updateMarketingAssetSchema.safeParse(values)
        if (!parsed.success) {
          parsed.error.issues.forEach((issue) => {
            const field = issue.path[0]
            if (typeof field === "string") {
              form.setError(field as keyof FormShape, {
                message: issue.message,
              })
            }
          })
          return
        }

        result = await updateMarketingAsset(
          parsed.data as UpdateMarketingAssetSchema
        )
      }

      if (result.error) {
        toast.error(result.error)
        return
      }

      toast.success(
        mode === "create"
          ? dictionary.toasts.created
          : dictionary.toasts.updated
      )

      if (onClose) {
        onClose()
      } else {
        router.push("/dashboards/admin/marketing-assets")
      }
      router.refresh()
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{dictionary.form.detailsTitle}</CardTitle>
            <CardDescription>
              {dictionary.form.detailsDescription}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {mode === "edit" ? (
              <input type="hidden" {...form.register("id")} />
            ) : null}

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{dictionary.form.titleLabel}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={dictionary.form.titlePlaceholder}
                    />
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
                  <FormLabel>{dictionary.form.descriptionLabel}</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      value={field.value ?? ""}
                      onChange={(event) => field.onChange(event.target.value)}
                      placeholder={dictionary.form.descriptionPlaceholder}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{dictionary.form.typeLabel}</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value: "IMAGE" | "VIDEO") => {
                        field.onChange(value)
                        form.setValue("url", "")
                        form.setValue("thumbnailUrl", null)
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={dictionary.form.typePlaceholder}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="IMAGE">
                          {dictionary.form.typeImage}
                        </SelectItem>
                        <SelectItem value="VIDEO">
                          {dictionary.form.typeVideo}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-2xl border border-border/50 bg-muted/20 p-4 transition-colors hover:bg-muted/40">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base font-semibold">
                        {dictionary.form.isActiveLabel || "Status"}
                      </FormLabel>
                      <CardDescription className="text-[13px]">
                        {dictionary.form.isActiveDescription ||
                          "Asset will be visible to users"}
                      </CardDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className="data-[state=checked]:bg-[#34C759]"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
        </Card>

        {type === "IMAGE" ? (
          <Card>
            <CardHeader>
              <CardTitle>{dictionary.form.imageTitle}</CardTitle>
              <CardDescription>
                {dictionary.form.imageDescription}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="url"
                render={() => (
                  <FormItem>
                    {url ? (
                      <div className="relative flex justify-center rounded-xl border bg-muted/20 p-4">
                        <img
                          src={url}
                          alt={dictionary.form.imageAlt || "Image preview"}
                          className="max-h-[400px] w-auto object-contain rounded-lg shadow-sm"
                        />
                        <div className="absolute end-4 top-4">
                          <Button
                            type="button"
                            variant="secondary"
                            className="h-9 px-4 rounded-full shadow-md bg-background/80 backdrop-blur-md hover:bg-background border border-border/50 text-sm font-medium flex items-center gap-2 transition-transform hover:scale-105"
                            onClick={() => {
                              form.setValue("url", "")
                              form.setValue("thumbnailUrl", null)
                            }}
                          >
                            <X className="h-3.5 w-3.5" />
                            Replace Image
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <CroppableImageUpload
                        onUploadComplete={(url) => {
                          form.setValue("url", url, {
                            shouldValidate: true,
                          })
                        }}
                      />
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>{dictionary.form.videoTitle}</CardTitle>
              <CardDescription>
                {dictionary.form.videoDescription}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{dictionary.form.videoUrlLabel}</FormLabel>
                    <FormControl>
                      <Input
                        value={field.value ?? ""}
                        onChange={(event) => field.onChange(event.target.value)}
                        placeholder="https://youtube.com/watch?v=... or youtube.com/shorts/..."
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        )}

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (onClose) onClose()
              else router.push("/dashboards/admin/marketing-assets")
            }}
          >
            {dictionary.form.cancel}
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <Loader2 className="me-2 h-4 w-4 animate-spin" />
            ) : null}
            {mode === "create"
              ? dictionary.form.createCta
              : dictionary.form.updateCta}
          </Button>
        </div>
      </form>
    </Form>
  )
}
