"use client"

import React, { useEffect, useRef, useState } from "react"
import {
  Cropper,
  ImageRestriction,
  RectangleStencil,
} from "react-advanced-cropper"
import { toast } from "sonner"
import {
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  RotateCcw,
  RotateCw,
} from "lucide-react"

import type { CropperRef } from "react-advanced-cropper"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Slider } from "@/components/ui/slider"

interface ImageCropperProps {
  file: File | null
  onCropComplete: (file: File) => void
  onCancel: () => void
}

export function ImageCropper({
  file,
  onCropComplete,
  onCancel,
}: ImageCropperProps) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [imageSrc, setImageSrc] = useState("")
  const cropperRef = useRef<CropperRef>(null)
  const previousZoomRef = useRef(1)

  useEffect(() => {
    if (!file) {
      setImageSrc("")
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageSrc(reader.result)
      }
    }

    reader.onerror = () => {
      toast.error("Failed to load image for cropping")
      setImageSrc("")
    }

    reader.readAsDataURL(file)

    return () => {
      if (reader.readyState === FileReader.LOADING) {
        reader.abort()
      }
    }
  }, [file])

  useEffect(() => {
    setZoom(1)
    previousZoomRef.current = 1
  }, [file])

  const handleZoomChange = (value: number) => {
    const nextZoom = Math.max(1, value)
    const factor = nextZoom / previousZoomRef.current

    if (cropperRef.current && Number.isFinite(factor) && factor > 0) {
      cropperRef.current.zoomImage(factor, {
        transitions: false,
        immediately: true,
        normalize: false,
      })
    }

    previousZoomRef.current = nextZoom
    setZoom(nextZoom)
  }

  const getOutputMimeType = (inputType: string) => {
    if (inputType === "image/png") return "image/png"
    if (inputType === "image/webp") return "image/webp"
    return "image/jpeg"
  }

  const handleSave = async () => {
    if (!file || !cropperRef.current) return

    setIsProcessing(true)

    try {
      const canvas = cropperRef.current.getCanvas({
        maxWidth: 4096,
        maxHeight: 4096,
      })

      if (!canvas) {
        toast.error("Could not generate cropped image")
        return
      }

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, getOutputMimeType(file.type), 0.92)
      })

      if (!blob) {
        toast.error("Could not generate cropped image")
        return
      }

      const croppedFile = new File([blob], file.name, {
        type: blob.type || file.type || "image/jpeg",
        lastModified: Date.now(),
      })

      onCropComplete(croppedFile)
    } catch (e) {
      toast.error("Failed to process crop")
      console.error(e)
    } finally {
      setIsProcessing(false)
    }
  }

  if (!file) return null

  return (
    <Dialog open={!!file} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="max-w-[800px] w-[90vw]">
        <DialogHeader>
          <DialogTitle>Advanced Crop (Optional)</DialogTitle>
        </DialogHeader>

        <div className="relative w-full h-[50vh] bg-black/10 rounded-xl overflow-hidden">
          <Cropper
            ref={cropperRef}
            key={`${file.name}-${file.lastModified}`}
            src={imageSrc}
            className="h-full w-full"
            transitions
            imageRestriction={ImageRestriction.fitArea}
            stencilComponent={RectangleStencil}
            stencilProps={{
              grid: true,
            }}
          />
        </div>

        <div className="mt-4 space-y-4 px-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => cropperRef.current?.rotateImage(-90)}
              disabled={isProcessing}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Rotate Left
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => cropperRef.current?.rotateImage(90)}
              disabled={isProcessing}
            >
              <RotateCw className="mr-2 h-4 w-4" />
              Rotate Right
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => cropperRef.current?.flipImage(true, false)}
              disabled={isProcessing}
            >
              <FlipHorizontal2 className="mr-2 h-4 w-4" />
              Flip H
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => cropperRef.current?.flipImage(false, true)}
              disabled={isProcessing}
            >
              <FlipVertical2 className="mr-2 h-4 w-4" />
              Flip V
            </Button>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Zoom</p>
            <Slider
              value={[zoom]}
              min={1}
              max={3}
              step={0.05}
              onValueChange={(val) => handleZoomChange(val[0])}
              disabled={isProcessing}
            />
          </div>
        </div>

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={onCancel} disabled={isProcessing}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isProcessing}>
            {isProcessing ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : null}
            Apply Crop
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
