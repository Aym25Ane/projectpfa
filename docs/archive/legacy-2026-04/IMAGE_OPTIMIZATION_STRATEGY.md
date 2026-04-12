# Image Optimization Strategy

## Current State Analysis

### Current Setup

- **Upload Service**: UploadThing (v7.7.4)
- **Image Optimization**: Disabled in `next.config.mjs` (`unoptimized: true`) to avoid Vercel costs
- **Max File Size**: 2MB per image (reduced from 8MB after client-side compression)
- **Max File Count**: 20 images per upload
- **Storage**: UploadThing CDN (`utfs.io`)
- **Caching**: PWA `StaleWhileRevalidate` strategy with 7-day expiration

### Why We Disabled Next.js Image Optimization

Vercel's free tier limits were exceeded:

- Image Optimization - Transformations: 5.2K / 5K (exceeded)
- Fluid Active CPU: exceeded
- Image Optimization - Cache Writes: 90K / 100K (almost exceeded)

### ✅ Implemented Solution: Client-Side Compression

We implemented **client-side image compression** using `browser-image-compression` to:

1. Reduce file sizes by 60-80% before upload
2. Convert images to WebP format for better compression
3. Avoid any Vercel image optimization costs
4. Speed up uploads and page loads

---

## Implementation Details

### 1. Compression Utility (`src/utils/image-compression.ts`)

```typescript
import imageCompression from "browser-image-compression"

// Preset configurations for different use cases
export const compressionPresets = {
  thumbnail: {
    maxSizeMB: 0.05,
    maxWidthOrHeight: 300,
    fileType: "image/webp",
    initialQuality: 0.75,
  },
  product: {
    maxSizeMB: 0.5,
    maxWidthOrHeight: 1200,
    fileType: "image/webp",
    initialQuality: 0.85,
  },
  profile: {
    maxSizeMB: 0.15,
    maxWidthOrHeight: 400,
    fileType: "image/webp",
    initialQuality: 0.8,
  },
  fullSize: {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    fileType: "image/webp",
    initialQuality: 0.9,
  },
}
```

### 2. Integration with UploadThing

Both `UploadDropzone` and `UploadButton` components use the `onBeforeUploadBegin` callback:

```typescript
const handleBeforeUploadBegin = async (files: File[]): Promise<File[]> => {
  setIsCompressing(true)
  const compressedFiles = await compressImages(files, compressionPresets.product)
  setIsCompressing(false)
  return compressedFiles
}

<UploadDropzone
  endpoint={endpoint}
  onBeforeUploadBegin={handleBeforeUploadBegin}
  // ... other props
/>
```

### 3. Updated Components

- **Product Upload** (`src/app/[lang]/(dashboard-layout)/dashboards/admin/products/new/_components/upload.tsx`)
  - Uses `compressionPresets.product` (max 500KB, 1200px)
- **Profile Settings** (`src/components/dashboards/settings/_components/general-settings.tsx`)
  - Uses `compressionPresets.profile` (max 150KB, 400px)

---

## Future Optimization Strategies (Optional)

**Best for**: More control, generating multiple sizes, thumbnail generation

#### Implementation

1. **Create processing endpoint** (`src/app/api/uploadthing/process/route.ts`):

```typescript
import { NextRequest, NextResponse } from "next/server"
import sharp from "sharp"

export async function POST(request: NextRequest) {
  const formData = await request.formData()
  const file = formData.get("file") as File

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())

  // Generate optimized versions
  const [optimized, thumbnail] = await Promise.all([
    sharp(buffer)
      .resize(1920, 1920, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer(),
    sharp(buffer)
      .resize(300, 300, { fit: "cover" })
      .webp({ quality: 75 })
      .toBuffer(),
  ])

  // Upload both to UploadThing
  // ... upload logic

  return NextResponse.json({
    optimized: { url: "...", size: optimized.length },
    thumbnail: { url: "...", size: thumbnail.length },
  })
}
```

2. **Modify UploadThing core** to process on complete:

```typescript
// In src/app/api/uploadthing/core.ts
import sharp from "sharp"
import { UTApi } from "uploadthing/server"

const utapi = new UTApi()

export const ourFileRouter = {
  imageUploader: f({ image: { maxFileSize: "8MB", maxFileCount: 20 } })
    .middleware(async ({ req }) => {
      const user = await auth()
      if (!user) throw new UploadThingError("Unauthorized")
      return { userId: user.id }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // Fetch the uploaded image
      const response = await fetch(file.url)
      const buffer = Buffer.from(await response.arrayBuffer())

      // Process with Sharp
      const optimized = await sharp(buffer)
        .resize(1920, 1920, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer()

      // Upload optimized version
      const uploadResult = await utapi.uploadFiles(
        new File([optimized], file.name.replace(/\.[^/.]+$/, ".webp"), {
          type: "image/webp",
        })
      )

      // Delete original
      await utapi.deleteFiles([file.key])

      return {
        url: uploadResult.data?.url || file.url,
        name: file.name,
        key: uploadResult.data?.key || file.key,
      }
    }),
}
```

---

### 🌐 Strategy 3: Use UploadThing Image Transformations

**Best for**: Zero configuration, CDN-based transformations

UploadThing supports image transformations via URL parameters. Modify image URLs on the fly:

```typescript
// src/utils/image-url.ts
export function getOptimizedImageUrl(
  url: string,
  options: {
    width?: number;
    height?: number;
    quality?: number;
    format?: 'webp' | 'avif' | 'jpeg' | 'png';
  } = {}
): string {
  if (!url.includes('utfs.io')) return url;

  const { width = 800, quality = 80, format = 'webp' } = options;

  // UploadThing CDN transformation URL format
  // Note: Check UploadThing docs for exact syntax as it may vary
  const urlObj = new URL(url);
  urlObj.searchParams.set('w', width.toString());
  urlObj.searchParams.set('q', quality.toString());
  urlObj.searchParams.set('f', format);

  return urlObj.toString();
}

// Usage in components
<Image
  src={getOptimizedImageUrl(product.image, { width: 400, quality: 75 })}
  alt={product.name}
  width={400}
  height={400}
/>
```

---

### 📱 Strategy 4: Implement Responsive Images with srcSet

```typescript
// src/components/ui/optimized-image.tsx
'use client';

import Image from 'next/image';
import { getOptimizedImageUrl } from '@/utils/image-url';

interface OptimizedImageProps {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
}

const imageSizes = [320, 640, 768, 1024, 1280, 1920];

export function OptimizedImage({
  src,
  alt,
  sizes = '100vw',
  className,
  priority = false,
}: OptimizedImageProps) {
  // Generate srcSet for responsive loading
  const srcSet = imageSizes
    .map(size => `${getOptimizedImageUrl(src, { width: size })} ${size}w`)
    .join(', ');

  return (
    <picture>
      <source
        type="image/webp"
        srcSet={srcSet}
        sizes={sizes}
      />
      <img
        src={getOptimizedImageUrl(src, { width: 800 })}
        alt={alt}
        className={className}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  );
}
```

---

### 🔄 Strategy 5: Enable Next.js Image Optimization

Instead of disabling optimization, configure it properly:

```javascript
// next.config.mjs
images: {
  unoptimized: false, // Enable optimization
  formats: ['image/avif', 'image/webp'],
  deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
  imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  minimumCacheTTL: 60 * 60 * 24 * 30, // 30 days
  remotePatterns: [
    {
      protocol: "https",
      hostname: "utfs.io",
      port: "",
      pathname: "/**",
    },
  ],
},
```

---

## Recommended Implementation Plan

### Phase 1: Immediate (Client-Side Compression) ⚡

1. Install `browser-image-compression`
2. Create `src/utils/image-compression.ts`
3. Update `upload.tsx` and `general-settings.tsx` to compress before upload
4. **Expected Impact**: 60-80% reduction in upload size

### Phase 2: Short-Term (Display Optimization) 📱

1. Create `OptimizedImage` component
2. Add lazy loading with `loading="lazy"`
3. Implement blur placeholder with `placeholder="blur"`
4. **Expected Impact**: 40-50% faster initial page load

### Phase 3: Medium-Term (Server Processing) 🖥️

1. Add Sharp-based processing in `onUploadComplete`
2. Generate thumbnails automatically
3. Store multiple sizes for each image
4. **Expected Impact**: Optimal images for all use cases

### Phase 4: Long-Term (CDN & Caching) 🌐

1. Re-enable Next.js image optimization
2. Configure proper cache headers
3. Implement image preloading for critical images
4. **Expected Impact**: Near-instant image loading

---

## Quick Wins Checklist

- [x] Add `browser-image-compression` package
- [x] Compress images before upload (target: 500KB max for products, 150KB for profiles)
- [x] Convert to WebP format for 30-50% size reduction
- [x] Update UploadThing max file size from 8MB to 2MB
- [x] Add compression progress indicator in UI
- [x] Add `loading="lazy"` to non-critical images
- [x] Add `decoding="async"` to all images
- [x] Implement blur placeholders

---

## File Size Guidelines

| Use Case       | Max Size | Max Dimension | Format | Quality |
| -------------- | -------- | ------------- | ------ | ------- |
| Product Images | 500KB    | 1200px        | WebP   | 85%     |
| Thumbnails     | 50KB     | 300px         | WebP   | 75%     |
| Profile Photos | 100KB    | 400px         | WebP   | 80%     |
| Hero Images    | 1MB      | 1920px        | WebP   | 90%     |
| Banners        | 500KB    | 1920x400      | WebP   | 85%     |

---

## Measuring Impact

Add logging to track compression performance:

```typescript
// In upload handler
const originalSize = files.reduce((sum, f) => sum + f.size, 0)
const compressedSize = compressedFiles.reduce((sum, f) => sum + f.size, 0)
const savings = ((1 - compressedSize / originalSize) * 100).toFixed(1)

console.log(
  `[Image Optimization] Total: ${(originalSize / 1024 / 1024).toFixed(2)}MB → ${(compressedSize / 1024 / 1024).toFixed(2)}MB (${savings}% saved)`
)

// Track in analytics
analytics.track("image_compression", {
  originalSize,
  compressedSize,
  savingsPercent: parseFloat(savings),
  fileCount: files.length,
})
```

---

## Additional Resources

- [browser-image-compression](https://github.com/Donaldcwl/browser-image-compression)
- [Sharp Documentation](https://sharp.pixelplumbing.com/)
- [UploadThing Documentation](https://docs.uploadthing.com/)
- [Next.js Image Optimization](https://nextjs.org/docs/app/building-your-application/optimizing/images)
- [Web.dev Image Optimization Guide](https://web.dev/fast/#optimize-your-images)
