"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { AssetType } from "@prisma/client"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

import type {
  CreateMarketingAssetSchema,
  UpdateMarketingAssetSchema,
} from "../_lib/validations"

import { cn } from "@/lib/utils"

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
  inModal?: boolean
}

export function MarketingAssetForm({
  mode,
  dictionary,
  initialValues,
  onClose,
  inModal = false,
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

  const formBody = (
    <>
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
                <FormItem className="space-y-2">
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
                      <SelectTrigger className="h-10">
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
                <FormItem className="space-y-2">
                  <FormLabel>
                    {dictionary.form.isActiveLabel || "Status"}
                  </FormLabel>
                  <FormControl>
                    <div className="flex h-10 items-center justify-between rounded-md border border-input bg-background px-3">
                      <span className="text-sm text-muted-foreground">
                        {field.value
                          ? dictionary.form.activeLabel || "Active"
                          : dictionary.form.inactiveLabel || "Inactive"}
                      </span>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className="data-[state=checked]:bg-[#34C759]"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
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
                    <div className="space-y-3">
                      <div className="relative flex justify-center rounded-xl border bg-muted/20 p-4">
                        <img
                          src={url}
                          alt={dictionary.form.imageAlt || "Image preview"}
                          className="max-h-[400px] w-auto object-contain rounded-lg shadow-sm"
                        />
                      </div>
                      <CroppableImageUpload
                        variant="actions"
                        cropSourceUrl={url}
                        onUploadComplete={(nextUrl) => {
                          form.setValue("url", nextUrl, {
                            shouldValidate: true,
                          })
                          form.setValue("thumbnailUrl", null)
                        }}
                      />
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
                      placeholder={dictionary.form.videoUrlPlaceholder}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>
      )}

      <div
        className={cn(
          "flex items-center justify-end gap-2",
          inModal && "border-t border-border/40 bg-muted/10 px-4 py-4 md:px-5"
        )}
      >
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
          {isPending ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : null}
          {mode === "create"
            ? dictionary.form.createCta
            : dictionary.form.updateCta}
        </Button>
      </div>
    </>
  )

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {formBody}
      </form>
    </Form>
  )
}
