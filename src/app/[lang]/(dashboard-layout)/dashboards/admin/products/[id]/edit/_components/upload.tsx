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
  key: string
}

interface UploadComponentProps {
  endpoint: 'imageUploader' | 'videoUploader'
  value?: UploadedFile[]
  onChange?: (files: UploadedFile[]) => void
}

export default function UploadComponent({ endpoint, value = [], onChange }: UploadComponentProps) {
  const [isUploading, setIsUploading] = useState(false)
  
  const isImageUpload = endpoint === 'imageUploader'
  const maxFiles = isImageUpload ? 20 : 1
  const remainingSlots = maxFiles - value.length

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
      name: file.name,
      key: file.key,
    }))
    
    const newFiles = [...value, ...uploadedFiles]
    
    // Call onChange handler
    onChange?.(newFiles)
    
    toast.success(`Successfully uploaded ${res.length} files`)
  }, [value, onChange])

  const handleUploadError = useCallback((error: Error) => {
    setIsUploading(false)
    console.error('UploadThing error:', error)
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack,
      cause: (error as any).cause,
    })
    
    // More specific error messages
    let errorMessage = error.message
    if (error.message.includes('XHR failed 400')) {
      errorMessage = 'Upload failed: Bad request. This might be due to file format or server configuration issues.'
    } else if (error.message.includes('CORS')) {
      errorMessage = 'Upload failed: Cross-origin request blocked.'
    } else if (error.message.includes('timeout')) {
      errorMessage = 'Upload failed: Request timed out. Please try again.'
    }
    
    toast.error(`Upload error: ${errorMessage}`)
  }, [])

  const removeFile = useCallback(async (indexToRemove: number) => {
    const fileToRemove = value[indexToRemove]
    
    if (fileToRemove?.key) {
      try {
        // Delete from UploadThing using the file key
        const response = await fetch('/api/uploadthing/delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ keys: [fileToRemove.key] }),
        })
        
        if (!response.ok) {
          console.warn('Failed to delete file from UploadThing:', fileToRemove.key)
        }
      } catch (error) {
        console.warn('Error deleting file from UploadThing:', error)
      }
    }
    
    // Remove from local state regardless of UploadThing deletion result
    const newFiles = value.filter((_, index) => index !== indexToRemove)
    onChange?.(newFiles)
    toast.success('File removed')
  }, [value, onChange])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label>
          {isImageUpload ? 'Product Images' : 'Product Video'} 
          <span className="text-muted-foreground ml-2">
            ({value.length}/{maxFiles})
          </span>
        </Label>
        {isUploading && (
          <div className="flex items-center text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Uploading...
          </div>
        )}
      </div>

      {/* Uploaded Files Display */}
      {value.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {value.map((file, index) => (
            <div key={file.key || file.url} className="relative group aspect-square">
              {isImageUpload ? (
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
      )}

      {/* UploadThing Dropzone */}
      {remainingSlots > 0 && (
        <div className="relative">
          {/* UploadThing Dropzone - Using any to bypass typing issue */}
          <UploadDropzone
            {...({
              endpoint,
              onUploadBegin: () => {
                console.log('Upload started for endpoint:', endpoint)
                setIsUploading(true)
              },
              onClientUploadComplete: handleClientUploadComplete,
              onUploadError: handleUploadError,
              appearance: {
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
              },
            } as any)}
          />
        </div>
      )}

      {remainingSlots === 0 && (
        <div className="text-center text-muted-foreground p-4 border border-dashed rounded-lg">
          Maximum number of files reached ({maxFiles})
        </div>
      )}
    </div>
  )
}
