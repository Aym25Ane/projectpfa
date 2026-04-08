"use client"

import React, { useRef, useState } from "react"
import { useUploadThing } from "@/utils/uploadthing"
import { toast } from "sonner"
import { Loader2, RefreshCw, Scissors, UploadCloud } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ImageCropper } from "./image-cropper"

interface CroppableImageUploadProps {
  onUploadComplete: (url: string) => void
  variant?: "dropzone" | "actions"
  cropSourceUrl?: string | null
}

export function CroppableImageUpload({
  onUploadComplete,
  variant = "dropzone",
  cropSourceUrl,
}: CroppableImageUploadProps) {
  const [fileToCrop, setFileToCrop] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isUploadingCropped, setIsUploadingCropped] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cropFileInputRef = useRef<HTMLInputElement>(null)

  const { startUpload } = useUploadThing("imageUploader", {
    onClientUploadComplete: (res) => {
      setIsUploading(false)
      setIsUploadingCropped(false)
      if (res && res[0]) {
        onUploadComplete(res[0].url)
      }
    },
    onUploadError: (e) => {
      setIsUploading(false)
      setIsUploadingCropped(false)
      toast.error(`Upload failed: ${e.message}`)
    },
  })

  const uploadFile = async (file: File, options?: { cropped?: boolean }) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file")
      return
    }

    setIsUploading(true)
    setIsUploadingCropped(Boolean(options?.cropped))
    await startUpload([file])
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    await uploadFile(e.target.files[0])
    e.target.value = ""
  }

  const handleCropFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFileToCrop(e.target.files[0])
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0]
      void uploadFile(file)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleCropComplete = async (croppedFile: File) => {
    setFileToCrop(null)
    if (cropFileInputRef.current) cropFileInputRef.current.value = ""
    await uploadFile(croppedFile, { cropped: true })
  }

  const handleCropCurrentImage = async () => {
    if (!cropSourceUrl) {
      cropFileInputRef.current?.click()
      return
    }

    try {
      const response = await fetch(cropSourceUrl)
      if (!response.ok) {
        throw new Error(`Failed with status ${response.status}`)
      }

      const blob = await response.blob()
      const extension = blob.type.split("/")[1] || "jpg"
      const file = new File([blob], `asset-to-crop.${extension}`, {
        type: blob.type || "image/jpeg",
        lastModified: Date.now(),
      })
      setFileToCrop(file)
    } catch {
      toast.error("Could not load current image for cropping")
      cropFileInputRef.current?.click()
    }
  }

  return (
    <div className="w-full">
      {fileToCrop && (
        <ImageCropper
          file={fileToCrop}
          onCropComplete={handleCropComplete}
          onCancel={() => {
            setFileToCrop(null)
            if (cropFileInputRef.current) cropFileInputRef.current.value = ""
          }}
        />
      )}

      {variant === "dropzone" ? (
        <>
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center w-full h-56 border-2 border-dashed rounded-xl cursor-pointer hover:bg-muted/50 transition-colors border-muted-foreground/30 bg-muted/10 relative"
          >
            {isUploading ? (
              <div className="flex flex-col items-center justify-center text-muted-foreground space-y-4">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-sm font-medium">
                  {isUploadingCropped
                    ? "Uploading cropped image..."
                    : "Uploading original image..."}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-muted-foreground space-y-4">
                <div className="p-4 bg-background rounded-full shadow-sm border">
                  <UploadCloud className="h-8 w-8 text-primary" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Click or drag image to upload
                  </p>
                  <p className="text-xs">
                    Uploads the original image. Cropping is optional.
                  </p>
                </div>
              </div>
            )}
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/*"
              onChange={handleFileChange}
              disabled={isUploading}
            />
          </div>

          <div className="mt-3 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => cropFileInputRef.current?.click()}
              className="gap-2"
            >
              <Scissors className="h-4 w-4" />
              Advanced crop (optional)
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="gap-2"
            >
              {isUploading && !isUploadingCropped ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Replace image
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => {
                void handleCropCurrentImage()
              }}
              className="gap-2"
            >
              {isUploading && isUploadingCropped ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Scissors className="h-4 w-4" />
              )}
              Crop current image
            </Button>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/*"
            onChange={handleFileChange}
            disabled={isUploading}
          />
        </>
      )}

      <input
        type="file"
        ref={cropFileInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleCropFileChange}
        disabled={isUploading}
      />
    </div>
  )
}
