'use client'

import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { UploadDropzone } from '@/utils/uploadthing'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import Image from 'next/image'
import { X, Loader2 } from 'lucide-react'


interface UploadedFile {
  url: string
  name: string
}

interface UploadComponentProps {
  endpoint: 'imageUploader' | 'videoUploader'
  value?: UploadedFile[]
  onChange?: (files: UploadedFile[]) => void
}

export default function UploadComponent({ endpoint, value = [], onChange }: UploadComponentProps) {
  const [isUploading, setIsUploading] = useState(false)

  const handleClientUploadComplete = useCallback((res: Array<{ url: string; name: string; key: string; size: number }>) => {
    setIsUploading(false)
    console.log("UploadThing client upload complete:", res)
    
    if (!res?.length) {
      console.warn("No files in upload response")
      return
    }
    
    // Transform uploadthing response to our format
    const uploadedFiles: UploadedFile[] = res.map(file => ({
      url: file.url,
      name: file.name
    }))
    
    const newFiles = [...value, ...uploadedFiles]
    
    // Call onChange handler
    onChange?.(newFiles)
    
    toast.success(`Successfully uploaded ${res.length} files`)
  }, [value, onChange])

  const handleUploadError = useCallback((error: Error) => {
    setIsUploading(false)
    toast.error(`Upload error: ${error.message}`)
  }, [])

  const removeFile = useCallback((indexToRemove: number) => {
    const newFiles = value.filter((_, index) => index !== indexToRemove)
    
    // Call onChange handler
    onChange?.(newFiles)
  }, [value, onChange])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>{endpoint === 'imageUploader' ? 'Product Images' : 'Product Video'}</Label>
        {isUploading && (
          <div className="flex items-center text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Uploading...
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {value.map((file, index) => (
          <div key={file.url} className="relative group aspect-square">
            {endpoint === 'imageUploader' ? (
              <Image
                src={file.url}
                alt={file.name}
                fill
                className="object-cover rounded-lg"
              />
            ) : (
              <video src={file.url} className="w-full h-full object-cover rounded-lg" controls />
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

      <UploadDropzone
        endpoint={endpoint}
        onUploadBegin={() => setIsUploading(true)}
        onClientUploadComplete={handleClientUploadComplete}
        onUploadError={handleUploadError}
        appearance={{
          container: {
            border: '2px dashed hsl(var(--border))',
            borderRadius: '8px',
            backgroundColor: 'hsl(var(--background))',
            padding: '2rem',
            opacity: isUploading ? 0.5 : 1,
            pointerEvents: isUploading ? 'none' : 'auto',
          },
          button: {
            backgroundColor: 'hsl(var(--primary))',
            color: 'hsl(var(--primary-foreground))',
            border: 'none',
            borderRadius: '6px',
            padding: '0.5rem 1rem',
            fontSize: '0.875rem',
            fontWeight: '500',
            cursor: 'pointer',
          },
          allowedContent: {
            color: 'hsl(var(--muted-foreground))',
            fontSize: '0.875rem',
          },
          label: {
            color: 'hsl(var(--foreground))',
            fontSize: '1rem',
            fontWeight: '500',
          },
        }}
      />
    </div>
  )
}
