# Vercel Deployment Guide for NextAuth with i18n

## Environment Variables Required in Vercel

Make sure to set these environment variables in your Vercel project dashboard:

### Required for Production:
```bash
# Database
DATABASE_URL="your-production-database-url"
DATABASE_URL_UNPOOLED="your-production-database-unpooled-url"

# Authentication (CRITICAL)
AUTH_SECRET="354B53935F2FFD2A258728F4C6893"  # Use same secret from .env
AUTH_URL="https://your-domain.vercel.app"    # Your production URL
AUTH_TRUST_HOST="true"                       # Required for Vercel

# API
API_URL="https://your-domain.vercel.app/api" # Your production API URL
BASE_URL="https://your-domain.vercel.app"    # Your production base URL

# Application
HOME_PATHNAME="/dashboards/admin/analytics"
NEXT_PUBLIC_HOME_PATHNAME="/dashboards/admin/analytics"

# External Services (if needed)
RESEND_API_KEY="your-resend-api-key"
UPLOADTHING_TOKEN="your-uploadthing-token"
```

### Environment Variable Setup in Vercel:
1. Go to your Vercel project dashboard
2. Navigate to Settings → Environment Variables
3. Add each variable for the "Production" environment
4. Make sure `AUTH_SECRET` matches your local development secret
5. Set `AUTH_URL` to your production domain
6. Set `AUTH_TRUST_HOST` to `"true"`

## Key Changes Made:

### 1. Middleware Updates (`src/middleware.ts`):
- Added skip for NextAuth API routes to prevent infinite redirects
- Updated secret resolution to support both `AUTH_SECRET` and `NEXTAUTH_SECRET`

### 2. NextAuth Configuration (`src/auth.ts`):
- Added `trustHost: true` for Vercel compatibility
- Enhanced redirect callback with locale handling
- Improved production URL handling

### 3. Sign-in Form (`src/components/auth/sign-in-form.tsx`):
- Changed to manual redirect using `window.location.href`
- Added production-compatible redirect handling
- Disabled automatic NextAuth redirect

## Deployment Steps:

1. **Set Environment Variables**: Add all required environment variables in Vercel dashboard
2. **Deploy**: Push your changes to trigger a new deployment
3. **Test**: Try signing in on the production URL

## Common Issues and Solutions:

### Issue: "NEXTAUTH_URL_INTERNAL" error
**Solution**: Make sure `AUTH_URL` is set correctly in Vercel environment variables

### Issue: Infinite redirects
**Solution**: Ensure middleware skips `/api/auth` routes (already implemented)

### Issue: Redirect after sign-in fails
**Solution**: Use manual redirect with `window.location.href` (already implemented)

### Issue: Locale not preserved in redirects
**Solution**: Enhanced redirect callback handles locale prefixes (already implemented)

## Verification:

After deployment, test the following flow:
1. Visit your production URL
2. Navigate to a protected route (should redirect to sign-in)
3. Sign in with valid credentials
4. Should redirect to `/en/dashboards/admin/analytics`

If issues persist, check Vercel Function logs for detailed error messages.
