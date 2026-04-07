"use client"

import React, { useRef, useState } from "react"
import { useUploadThing } from "@/utils/uploadthing"
import { toast } from "sonner"
import { Loader2, UploadCloud } from "lucide-react"

import { ImageCropper } from "./image-cropper"

interface CroppableImageUploadProps {
  onUploadComplete: (url: string) => void
}

export function CroppableImageUpload({
  onUploadComplete,
}: CroppableImageUploadProps) {
  const [fileToCrop, setFileToCrop] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { startUpload } = useUploadThing("imageUploader", {
    onClientUploadComplete: (res) => {
      setIsUploading(false)
      if (res && res[0]) {
        onUploadComplete(res[0].url)
      }
    },
    onUploadError: (e) => {
      setIsUploading(false)
      toast.error(`Upload failed: ${e.message}`)
    },
  })

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFileToCrop(e.target.files[0])
    }
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0]
      if (file.type.startsWith("image/")) {
        setFileToCrop(file)
      } else {
        toast.error("Please drop an image file")
      }
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleCropComplete = async (croppedFile: File) => {
    setFileToCrop(null)
    setIsUploading(true)
    await startUpload([croppedFile])
  }

  return (
    <div className="w-full">
      {fileToCrop && (
        <ImageCropper
          file={fileToCrop}
          onCropComplete={handleCropComplete}
          onCancel={() => {
            setFileToCrop(null)
            if (fileInputRef.current) fileInputRef.current.value = ""
          }}
        />
      )}

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={() => fileInputRef.current?.click()}
        className="flex flex-col items-center justify-center w-full h-56 border-2 border-dashed rounded-xl cursor-pointer hover:bg-muted/50 transition-colors border-muted-foreground/30 bg-muted/10 relative"
      >
        {isUploading ? (
          <div className="flex flex-col items-center justify-center text-muted-foreground space-y-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium">Uploading cropped image...</p>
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
                Supports resizing & cropping before upload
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
    </div>
  )
}
