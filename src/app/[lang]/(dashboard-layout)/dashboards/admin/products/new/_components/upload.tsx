"use client"

import { useCallback, useState } from "react"
import Image from "next/image"
import { compressImages, compressionPresets } from "@/utils/image-compression"
import { UploadDropzone } from "@/utils/uploadthing"
import { toast } from "sonner"
import { Loader2, X } from "lucide-react"

import type { AdminDashboardDictionary, LocaleType } from "@/types"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

interface UploadedFile {
  url: string
  name: string
  key: string
}

interface UploadComponentProps {
  endpoint: "imageUploader" | "videoUploader"
  value?: UploadedFile[]
  onChange?: (files: UploadedFile[]) => void
  dictionary: AdminDashboardDictionary["products"]["create"]["media"]
  locale: LocaleType
}

export default function UploadComponent({
  endpoint,
  value = [],
  onChange,
  dictionary,
  locale: _locale,
}: UploadComponentProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [isCompressing, setIsCompressing] = useState(false)

  const isImageUpload = endpoint === "imageUploader"
  const maxFiles = isImageUpload ? 20 : 1
  const remainingSlots = maxFiles - value.length

  /**
   * Compress images before upload to reduce file size.
   * This runs client-side to avoid Vercel image optimization costs.
   */
  const handleBeforeUploadBegin = useCallback(
    async (files: File[]): Promise<File[]> => {
      // Skip compression for video uploads
      if (!isImageUpload) {
        return files
      }

      setIsCompressing(true)
      toast.info(dictionary.optimizingImages ?? "Optimizing images...")

      try {
        const compressedFiles = await compressImages(
          files,
          compressionPresets.product
        )
        setIsCompressing(false)
        return compressedFiles
      } catch (error) {
        console.error("Image compression failed:", error)
        setIsCompressing(false)
        // Return original files if compression fails
        return files
      }
    },
    [isImageUpload, dictionary]
  )

  const handleClientUploadComplete = useCallback(
    (res: Array<{ url: string; name: string; key: string; size: number }>) => {
      setIsUploading(false)
      console.log("UploadThing client upload complete:", res)

      if (!res?.length) {
        console.warn("No files in upload response")
        return
      }

      // Transform uploadthing response to our format
      const uploadedFiles: UploadedFile[] = res.map((file) => ({
        url: file.url,
        name: file.name,
        key: file.key,
      }))

      const newFiles = [...value, ...uploadedFiles]

      // Call onChange handler
      onChange?.(newFiles)

      toast.success(
        dictionary.successUpload.replace("{count}", res.length.toString())
      )
    },
    [value, onChange, dictionary]
  )

  const handleUploadError = useCallback(
    (error: Error) => {
      setIsUploading(false)
      console.error("UploadThing error:", error)
      console.error("Error details:", {
        name: error.name,
        message: error.message,
        stack: error.stack,
        cause: (error as any).cause,
      })

      // More specific error messages
      let errorMessage = error.message
      if (error.message.includes("XHR failed 400")) {
        errorMessage = dictionary.uploadErrorBadRequest
      } else if (error.message.includes("CORS")) {
        errorMessage = dictionary.uploadErrorCORS
      } else if (error.message.includes("timeout")) {
        errorMessage = dictionary.uploadErrorTimeout
      }

      toast.error(dictionary.uploadError.replace("{message}", errorMessage))
    },
    [dictionary]
  )

  const removeFile = useCallback(
    async (indexToRemove: number) => {
      const fileToRemove = value[indexToRemove]

      if (fileToRemove?.key) {
        try {
          // Delete from UploadThing using the file key
          const response = await fetch("/api/uploadthing/delete", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ keys: [fileToRemove.key] }),
          })

          if (!response.ok) {
            console.warn(
              "Failed to delete file from UploadThing:",
              fileToRemove.key
            )
          }
        } catch (error) {
          console.warn("Error deleting file from UploadThing:", error)
        }
      }

      // Remove from local state regardless of UploadThing deletion result
      const newFiles = value.filter((_, index) => index !== indexToRemove)
      onChange?.(newFiles)
      toast.success(dictionary.fileRemoved)
    },
    [value, onChange, dictionary]
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>
          {isImageUpload ? dictionary.imagesLabel : dictionary.videoLabel}
          <span className="text-muted-foreground ml-2">
            {dictionary.fileCount
              .replace("{current}", value.length.toString())
              .replace("{max}", maxFiles.toString())}
          </span>
        </Label>
        {(isUploading || isCompressing) && (
          <div className="flex items-center text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            {isCompressing
              ? (dictionary.optimizingImages ?? "Optimizing...")
              : dictionary.uploading}
          </div>
        )}
      </div>

      {/* Uploaded Files Display */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {value.map((file, index) => (
            <div
              key={file.key || file.url}
              className="relative group aspect-square"
            >
              {isImageUpload ? (
                <Image
                  src={file.url}
                  alt={file.name}
                  fill
                  className="object-cover rounded-lg"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <video
                  src={file.url}
                  className="w-full h-full object-cover rounded-lg"
                  controls
                />
              )}
              <Button
                type="button"
                variant="destructive"
                size="icon"
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => removeFile(index)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* UploadThing Dropzone */}
      {remainingSlots > 0 && (
        <div className="relative">
          {/* UploadThing Dropzone - Using any to bypass typing issue */}
          <UploadDropzone
            {...({
              endpoint,
              onBeforeUploadBegin: handleBeforeUploadBegin,
              onUploadBegin: () => {
                console.log("Upload started for endpoint:", endpoint)
                setIsUploading(true)
              },
              onClientUploadComplete: handleClientUploadComplete,
              onUploadError: handleUploadError,
              appearance: {
                container: {
                  border: "2px dashed hsl(var(--border))",
                  borderRadius: "8px",
                  backgroundColor: "hsl(var(--background))",
                  padding: "2rem",
                  opacity: isUploading || isCompressing ? 0.5 : 1,
                  pointerEvents: isUploading || isCompressing ? "none" : "auto",
                },
                button: {
                  backgroundColor: "hsl(var(--primary))",
                  color: "hsl(var(--primary-foreground))",
                  border: "none",
                  borderRadius: "6px",
                  padding: "0.5rem 1rem",
                  fontSize: "0.875rem",
                  fontWeight: "500",
                  cursor: "pointer",
                },
                allowedContent: {
                  color: "hsl(var(--muted-foreground))",
                  fontSize: "0.875rem",
                },
                label: {
                  color: "hsl(var(--foreground))",
                  fontSize: "1rem",
                  fontWeight: "500",
                },
              },
            } as any)}
          />
        </div>
      )}

      {remainingSlots === 0 && (
        <div className="text-center text-muted-foreground p-4 border border-dashed rounded-lg">
          {dictionary.maxFilesReached.replace("{max}", maxFiles.toString())}
        </div>
      )}
    </div>
  )
}
