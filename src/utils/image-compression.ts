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
  const normalizedInputFile = await normalizeHeicIfNeeded(file)

  // Skip compression for non-image files
  if (!normalizedInputFile.type.startsWith("image/")) {
    return normalizedInputFile
  }

  // Skip compression for already small files (< 100KB)
  if (normalizedInputFile.size < 100 * 1024) {
    console.log(
      `[ImageCompression] Skipping ${normalizedInputFile.name} - already small (${formatFileSize(normalizedInputFile.size)})`
    )
    return normalizedInputFile
  }

  const finalOptions = {
    maxSizeMB: options.maxSizeMB ?? 0.7,
    maxWidthOrHeight: options.maxWidthOrHeight ?? 1200,
    useWebWorker: options.useWebWorker ?? true,
    fileType: options.fileType ?? ("image/webp" as const),
    initialQuality: options.initialQuality ?? 0.85,
    onProgress: options.onProgress,
  }

  try {
    const compressedBlob = await imageCompression(normalizedInputFile, finalOptions)
    const compressedFile = buildCompressedFile(
      normalizedInputFile,
      compressedBlob,
      finalOptions.fileType
    )

    const savings = (
      (1 - compressedFile.size / normalizedInputFile.size) *
      100
    ).toFixed(1)
    console.log(
      `[ImageCompression] ${normalizedInputFile.name}: ${formatFileSize(normalizedInputFile.size)} → ${formatFileSize(compressedFile.size)} (${savings}% saved)`
    )

    return compressedFile
  } catch (primaryError) {
    try {
      const fallbackOptions = {
        ...finalOptions,
        useWebWorker: false,
      }

      const compressedBlob = await imageCompression(
        normalizedInputFile,
        fallbackOptions
      )
      const compressedFile = buildCompressedFile(
        normalizedInputFile,
        compressedBlob,
        fallbackOptions.fileType
      )

      const savings = (
        (1 - compressedFile.size / normalizedInputFile.size) *
        100
      ).toFixed(1)
      console.log(
        `[ImageCompression] ${normalizedInputFile.name}: ${formatFileSize(normalizedInputFile.size)} → ${formatFileSize(compressedFile.size)} (${savings}% saved, worker fallback)`
      )

      return compressedFile
    } catch (fallbackError) {
      console.warn("[ImageCompression] Compression skipped:", file.name, {
        type: file.type,
        size: file.size,
        primaryError: normalizeError(primaryError),
        fallbackError: normalizeError(fallbackError),
      })
      return normalizedInputFile
    }
  }
}

/**
 * Compress multiple image files in parallel.
 */
export async function compressImages(
  files: File[],
  options: CompressionOptions = {}
): Promise<File[]> {
  const results: File[] = []

  for (const file of files) {
    const compressed = await compressImage(file, options)
    results.push(compressed)
  }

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

function buildCompressedFile(file: File, blob: Blob, fileType: string): File {
  const extension = fileType.split("/")[1]
  const newName = file.name.replace(/\.[^/.]+$/, `.${extension}`)

  return new File([blob], newName, {
    type: fileType,
  })
}

function normalizeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }

  try {
    return JSON.stringify(error)
  } catch {
    return String(error)
  }
}

const HEIF_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "mif1",
  "msf1",
])

async function normalizeHeicIfNeeded(file: File): Promise<File> {
  if (!(await isHeicOrHeif(file))) {
    return file
  }

  try {
    const { default: heic2any } = await import("heic2any")
    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.9,
    })

    const convertedBlob = Array.isArray(converted) ? converted[0] : converted
    if (!convertedBlob) {
      return file
    }

    const baseName = file.name.replace(/\.[^/.]+$/, "")
    const convertedFile = new File([convertedBlob], `${baseName}.jpg`, {
      type: "image/jpeg",
    })

    console.log(
      `[ImageCompression] HEIC normalized: ${file.name} (${formatFileSize(file.size)}) → ${convertedFile.name} (${formatFileSize(convertedFile.size)})`
    )

    return convertedFile
  } catch (error) {
    console.warn("[ImageCompression] Failed HEIC normalization:", file.name, {
      type: file.type,
      error: normalizeError(error),
    })
    return file
  }
}

async function isHeicOrHeif(file: File): Promise<boolean> {
  const mime = file.type.toLowerCase()
  if (mime === "image/heic" || mime === "image/heif") {
    return true
  }

  if (!mime.startsWith("image/")) {
    return false
  }

  try {
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer())
    if (header.length < 12) {
      return false
    }

    const boxType = String.fromCharCode(...header.slice(4, 8)).toLowerCase()
    const majorBrand = String.fromCharCode(...header.slice(8, 12)).toLowerCase()

    return boxType === "ftyp" && HEIF_BRANDS.has(majorBrand)
  } catch {
    return false
  }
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
    maxSizeMB: 0.7,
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
