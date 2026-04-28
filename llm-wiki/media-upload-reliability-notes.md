# Media Upload Reliability Notes

## Scope

Stabilization of admin product media uploads where some images appeared broken in preview cards after successful UploadThing callbacks.

## Confirmed Root Cause

- Some uploaded files are HEIC/HEIF payloads even when surfaced as `.jpg` / `image/jpeg` in app logs and UploadThing metadata.
- Verification from file-signature probe shows affected files start with `ftypheic` bytes (HEIC container signature), not JPEG `FF D8` bytes.
- Many browsers cannot decode HEIC in `<img>` reliably, so cards render as broken thumbnails while upload still succeeds.

## Supporting Evidence

- UploadThing callback is successful (`status: uploaded`, key present, URL resolvable).
- Problem files return HTTP 200 from both legacy and app-domain URLs but payload header bytes indicate HEIC container.
- Browser support for HEIF/HEIC remains limited (see caniuse `heif` feature data).

## Reliability and Cost Strategy

- Keep Next image optimization disabled (`images.unoptimized: true`) to avoid Vercel image optimization cost increases.
- Normalize HEIC/HEIF in-browser to JPEG before compression/upload.
- Continue client-side compression to reduce bandwidth/storage without server image transforms.
- Prefer UploadThing app-domain URL shape (`<appId>.ufs.sh`) for long-term compatibility.

## PWA Caching Safeguard

- UploadThing image URLs are excluded from SW runtime caching (set to `NetworkOnly`) to avoid stale/bad cached image responses masking newly uploaded files.

## Key Implementation Files

- `src/utils/image-compression.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/new/_components/upload.tsx`
- `src/app/api/uploadthing/core.ts`
- `next.config.mjs`
