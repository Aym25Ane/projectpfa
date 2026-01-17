import imageCompression from "browser-image-compression"

export interface CompressionOptions {
  maxSizeMB?: number
  maxWidthOrHeight?: number
  useWebWorker?: boolean
  fileType?: "image/jpeg" | "image/png" | "image/webp"
  initialQuality?: number
  onProgress?: (progress: number) => void
}

/**
 * Compress a single image file using browser-image-compression.
 * Converts to WebP format by default for optimal file size.
 */
export async function compressImage(
  file: File,
  options: CompressionOptions = {}
): Promise<File> {
  // Skip compression for non-image files
  if (!file.type.startsWith("image/")) {
    return file
  }

  // Skip compression for already small files (< 100KB)
  if (file.size < 100 * 1024) {
    console.log(
      `[ImageCompression] Skipping ${file.name} - already small (${formatFileSize(file.size)})`
    )
    return file
  }

  const finalOptions = {
    maxSizeMB: options.maxSizeMB ?? 0.5,
    maxWidthOrHeight: options.maxWidthOrHeight ?? 1200,
    useWebWorker: options.useWebWorker ?? true,
    fileType: options.fileType ?? ("image/webp" as const),
    initialQuality: options.initialQuality ?? 0.85,
    onProgress: options.onProgress,
  }

  try {
    const compressedBlob = await imageCompression(file, finalOptions)

    // Generate new filename with correct extension
    const extension = finalOptions.fileType.split("/")[1]
    const newName = file.name.replace(/\.[^/.]+$/, `.${extension}`)

    const compressedFile = new File([compressedBlob], newName, {
      type: finalOptions.fileType,
    })

    const savings = ((1 - compressedFile.size / file.size) * 100).toFixed(1)
    console.log(
      `[ImageCompression] ${file.name}: ${formatFileSize(file.size)} → ${formatFileSize(compressedFile.size)} (${savings}% saved)`
    )

    return compressedFile
  } catch (error) {
    console.error("[ImageCompression] Failed to compress:", file.name, error)
    // Return original file if compression fails
    return file
  }
}

/**
 * Compress multiple image files in parallel.
 */
export async function compressImages(
  files: File[],
  options: CompressionOptions = {}
): Promise<File[]> {
  const results = await Promise.all(
    files.map((file) => compressImage(file, options))
  )

  // Log total savings
  const originalTotal = files.reduce((sum, f) => sum + f.size, 0)
  const compressedTotal = results.reduce((sum, f) => sum + f.size, 0)
  const totalSavings = ((1 - compressedTotal / originalTotal) * 100).toFixed(1)

  console.log(
    `[ImageCompression] Total: ${formatFileSize(originalTotal)} → ${formatFileSize(compressedTotal)} (${totalSavings}% saved)`
  )

  return results
}

/**
 * Format file size in human-readable format
 */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

/**
 * Preset configurations for different use cases
 */
export const compressionPresets = {
  /** For product listing thumbnails */
  thumbnail: {
    maxSizeMB: 0.05,
    maxWidthOrHeight: 300,
    fileType: "image/webp" as const,
    initialQuality: 0.75,
  },
  /** For product detail images */
  product: {
    maxSizeMB: 0.5,
    maxWidthOrHeight: 1200,
    fileType: "image/webp" as const,
    initialQuality: 0.85,
  },
  /** For user profile photos */
  profile: {
    maxSizeMB: 0.15,
    maxWidthOrHeight: 400,
    fileType: "image/webp" as const,
    initialQuality: 0.8,
  },
  /** For high-quality full-size images */
  fullSize: {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    fileType: "image/webp" as const,
    initialQuality: 0.9,
  },
} as const
