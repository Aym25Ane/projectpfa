"use client"

import { useCallback, useEffect, useRef, useState } from "react"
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

interface UploadThingResponseFile {
  url?: string
  appUrl?: string
  ufsUrl?: string
  serverData?: {
    url?: string
    ufsUrl?: string
  } | null
  name: string
  key: string
  size: number
}

function getCanonicalUploadUrl(file: { key?: string; url?: string; ufsUrl?: string }) {
  if (file.ufsUrl) {
    return file.ufsUrl
  }

  if (file.key) {
    return `https://utfs.io/f/${file.key}`
  }

  return file.url ?? ""
}

function withCacheBust(url: string) {
  return `${url}${url.includes("?") ? "&" : "?"}__cb=${Date.now()}`
}

function getLikelyMimeTypeFromFileName(name: string): string | null {
  const lowered = name.toLowerCase()

  if (lowered.endsWith(".avif")) return "image/avif"
  if (lowered.endsWith(".webp")) return "image/webp"
  if (lowered.endsWith(".png")) return "image/png"
  if (lowered.endsWith(".gif")) return "image/gif"
  if (lowered.endsWith(".jpg") || lowered.endsWith(".jpeg")) return "image/jpeg"
  if (lowered.endsWith(".heic") || lowered.endsWith(".heif")) return "image/heic"

  return null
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
  const [previewUrlsByKey, setPreviewUrlsByKey] = useState<
    Record<string, string>
  >({})
  const [deletingFileKeys, setDeletingFileKeys] = useState<Set<string>>(
    () => new Set()
  )
  const [brokenImageKeys, setBrokenImageKeys] = useState<Set<string>>(
    () => new Set()
  )
  const currentBatchPreviewUrlsRef = useRef<string[]>([])
  const objectUrlsRef = useRef<Set<string>>(new Set())

  const isImageUpload = endpoint === "imageUploader"
  const maxFiles = isImageUpload ? 20 : 1
  const remainingSlots = maxFiles - value.length

  const clearCurrentBatchPreviewUrls = useCallback((revoke: boolean) => {
    if (revoke) {
      for (const previewUrl of currentBatchPreviewUrlsRef.current) {
        URL.revokeObjectURL(previewUrl)
        objectUrlsRef.current.delete(previewUrl)
      }
    }

    currentBatchPreviewUrlsRef.current = []
  }, [])

  useEffect(() => {
    const objectUrls = objectUrlsRef.current

    return () => {
      for (const url of objectUrls) {
        URL.revokeObjectURL(url)
      }
      objectUrls.clear()
    }
  }, [])

  useEffect(() => {
    const activeKeys = new Set(value.map((file) => file.key))

    setPreviewUrlsByKey((prev) => {
      const entries = Object.entries(prev)
      if (entries.length === 0) {
        return prev
      }

      const next: Record<string, string> = {}

      for (const [key, previewUrl] of entries) {
        if (activeKeys.has(key)) {
          next[key] = previewUrl
          continue
        }

        URL.revokeObjectURL(previewUrl)
        objectUrlsRef.current.delete(previewUrl)
      }

      return next
    })
  }, [value])

  useEffect(() => {
    const activeKeys = new Set(value.map((file) => file.key || file.url))

    setBrokenImageKeys((prev) => {
      if (prev.size === 0) {
        return prev
      }

      const next = new Set<string>()
      for (const key of prev) {
        if (activeKeys.has(key)) {
          next.add(key)
        }
      }

      return next.size === prev.size ? prev : next
    })
  }, [value])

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

      try {
        const compressedFiles = await compressImages(
          files,
          compressionPresets.product
        )

        clearCurrentBatchPreviewUrls(false)
        const previewUrls: string[] = []

        for (const file of compressedFiles) {
          const previewUrl = URL.createObjectURL(file)
          objectUrlsRef.current.add(previewUrl)
          previewUrls.push(previewUrl)
        }

        currentBatchPreviewUrlsRef.current = previewUrls

        return compressedFiles
      } catch (error) {
        console.error("Image compression failed:", error)

        clearCurrentBatchPreviewUrls(false)
        const previewUrls: string[] = []

        for (const file of files) {
          const previewUrl = URL.createObjectURL(file)
          objectUrlsRef.current.add(previewUrl)
          previewUrls.push(previewUrl)
        }

        currentBatchPreviewUrlsRef.current = previewUrls

        // Return original files if compression fails
        return files
      } finally {
        setIsCompressing(false)
      }
    },
    [isImageUpload, clearCurrentBatchPreviewUrls]
  )

  const handleClientUploadComplete = useCallback(
    (res: UploadThingResponseFile[]) => {
      setIsUploading(false)
      console.log("UploadThing client upload complete:", res)

      if (!res?.length) {
        console.warn("No files in upload response")
        return
      }

      // Transform uploadthing response to our format
      const uploadedFiles: UploadedFile[] = res
        .map<UploadedFile | null>((file) => {
          const resolvedUrl =
            file.serverData?.ufsUrl ||
            file.ufsUrl ||
            file.serverData?.url ||
            file.url ||
            file.appUrl ||
            getCanonicalUploadUrl({ key: file.key })

          if (!resolvedUrl) {
            console.warn("UploadThing response missing URL fields:", file)
            return null
          }

          return {
            url: resolvedUrl,
            name: file.name,
            key: file.key,
          }
        })
        .filter((file): file is UploadedFile => file !== null)

      const batchPreviewUrls = [...currentBatchPreviewUrlsRef.current]

      if (isImageUpload) {
        setPreviewUrlsByKey((prev) => {
          const next = { ...prev }

          uploadedFiles.forEach((file, index) => {
            const previewUrl = batchPreviewUrls[index]
            if (!previewUrl || !file.key) return
            next[file.key] = previewUrl
          })

          return next
        })
      }

      clearCurrentBatchPreviewUrls(false)

      if (uploadedFiles.length === 0) {
        toast.error(dictionary.uploadError.replace("{message}", "Missing uploaded file URL"))
        return
      }

      const newFiles = [...value, ...uploadedFiles]

      // Call onChange handler
      onChange?.(newFiles)

      toast.success(
        dictionary.successUpload.replace("{count}", res.length.toString())
      )
    },
    [value, onChange, dictionary, isImageUpload, clearCurrentBatchPreviewUrls]
  )

  const handleUploadError = useCallback(
    (error: Error) => {
      setIsUploading(false)
      clearCurrentBatchPreviewUrls(true)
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
    [dictionary, clearCurrentBatchPreviewUrls]
  )

  const removeFile = useCallback(
    async (indexToRemove: number) => {
      const fileToRemove = value[indexToRemove]
      if (!fileToRemove) return

      const previewUrl = previewUrlsByKey[fileToRemove.key]
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
        objectUrlsRef.current.delete(previewUrl)
        setPreviewUrlsByKey((prev) => {
          const next = { ...prev }
          delete next[fileToRemove.key]
          return next
        })
      }

      const fileKey = fileToRemove.key || fileToRemove.url
      if (deletingFileKeys.has(fileKey)) return

      setBrokenImageKeys((prev) => {
        if (!prev.has(fileKey)) {
          return prev
        }

        const next = new Set(prev)
        next.delete(fileKey)
        return next
      })

      setDeletingFileKeys((prev) => {
        const next = new Set(prev)
        next.add(fileKey)
        return next
      })

      if (fileToRemove.key) {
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

      setDeletingFileKeys((prev) => {
        const next = new Set(prev)
        next.delete(fileKey)
        return next
      })
    },
    [value, onChange, dictionary, deletingFileKeys, previewUrlsByKey]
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
            {isCompressing ? "Optimizing..." : dictionary.uploading}
          </div>
        )}
      </div>

      {/* Uploaded Files Display */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {value.map((file, index) => (
            // Track loading state per file
            // Keep key fallback for legacy values without a key
            <div
              key={file.key || file.url}
              className="relative group aspect-square"
            >
              {isImageUpload ? (
                brokenImageKeys.has(file.key || file.url) ? (
                  <div className="w-full h-full rounded-lg border border-dashed border-red-500/60 bg-red-500/10 text-red-200 p-3 flex flex-col justify-center">
                    <p className="text-xs font-semibold truncate" title={file.name}>
                      {file.name}
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-red-200/90">
                      {dictionary.uploadError.replace(
                        "{message}",
                        "This file format is not supported by this browser."
                      )}
                    </p>
                    <p className="mt-1 text-[11px] text-red-200/80">
                      {getLikelyMimeTypeFromFileName(file.name) === "image/heic"
                        ? "Detected HEIC/HEIF content. Convert to JPG/PNG/WebP on device and re-upload."
                        : "Try re-exporting as JPG/PNG/WebP and upload again."}
                    </p>
                  </div>
                ) : (
                  <img
                    src={previewUrlsByKey[file.key] ?? file.url}
                    alt={file.name}
                    className="w-full h-full object-cover rounded-lg"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      const attemptedRaw =
                        event.currentTarget.dataset.attemptedSrcs
                      const attempted = attemptedRaw
                        ? new Set(attemptedRaw.split("||"))
                        : new Set<string>()

                      attempted.add(event.currentTarget.src)

                      const previewUrl = previewUrlsByKey[file.key]
                      const canonicalUrl = getCanonicalUploadUrl({
                        key: file.key,
                      })

                      const candidates = [
                        previewUrl,
                        file.url,
                        canonicalUrl,
                        file.url ? withCacheBust(file.url) : "",
                        canonicalUrl ? withCacheBust(canonicalUrl) : "",
                      ].filter(Boolean)

                      const nextSrc = candidates.find((candidate) => {
                        return !attempted.has(candidate)
                      })

                      if (nextSrc) {
                        attempted.add(nextSrc)
                        event.currentTarget.dataset.attemptedSrcs =
                          Array.from(attempted).join("||")
                        event.currentTarget.src = nextSrc
                        return
                      }

                      const fileKey = file.key || file.url
                      setBrokenImageKeys((prev) => {
                        if (prev.has(fileKey)) {
                          return prev
                        }

                        const next = new Set(prev)
                        next.add(fileKey)
                        return next
                      })
                    }}
                  />
                )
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
                className="absolute top-2 right-2"
                onClick={() => removeFile(index)}
                disabled={deletingFileKeys.has(file.key || file.url)}
              >
                {deletingFileKeys.has(file.key || file.url) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <X className="h-4 w-4" />
                )}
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
