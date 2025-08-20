# UploadThing Production Debugging Guide

This guide will help you debug the "XHR failed 400" error in your production UploadThing deployment.

## Quick Diagnosis Steps

### 1. Deploy and Test in Production

First, deploy your updated code with the enhanced logging:

```bash
# Build and deploy
npm run build
# Deploy to your production environment (Vercel, etc.)
```

### 2. Monitor Production Logs

Watch your production logs while attempting an upload:

- **Vercel**: Check the Functions tab in your Vercel dashboard
- **Other platforms**: Check your platform's log viewer

Look for these specific log patterns:

**✅ Expected Success Pattern:**
```
UploadThing route handler initializing...
UploadThing: Image uploader middleware triggered
UploadThing: Starting authentication check
UploadThing: Session check result: { hasSession: true, hasUser: true, hasUserId: true, ... }
UploadThing: User authenticated successfully: { id: "...", email: "..." }
UploadThing: Image uploader middleware passed for user: ...
```

**❌ Authentication Failure Pattern:**
```
UploadThing: Starting authentication check
UploadThing: Session check result: { hasSession: false, ... }
UploadThing: No session found
```

**❌ Session Without User Pattern:**
```
UploadThing: Session check result: { hasSession: true, hasUser: false, ... }
UploadThing: Session exists but no user object
```

### 3. Common Issues and Solutions

#### Issue A: No Session in Production
**Symptoms:** `hasSession: false` in logs
**Causes:**
- Cookie domain mismatch
- Missing NEXTAUTH_URL environment variable
- Incorrect NEXTAUTH_SECRET

**Solution:**
```bash
# Check environment variables in production
NEXTAUTH_URL=https://your-domain.com  # Must match your production domain
NEXTAUTH_SECRET=your-secret-key       # Must be consistent
```

#### Issue B: Session Exists but No User
**Symptoms:** `hasSession: true, hasUser: false`
**Causes:**
- Database connection issues
- User record not found
- Session corruption

**Solution:**
- Check database connectivity in production
- Verify user exists in database
- Clear and re-authenticate session

#### Issue C: CORS or Domain Issues
**Symptoms:** Browser console shows CORS errors
**Solution:**
- Ensure NEXTAUTH_URL matches your production domain exactly
- Check UploadThing dashboard for correct domain configuration

### 4. Browser-Side Debugging

Open browser dev tools while uploading:

1. **Network Tab:**
   - Look for failed requests to `/api/uploadthing`
   - Check request headers (especially cookies)
   - Note exact error codes and messages

2. **Console Tab:**
   - Look for authentication-related errors
   - Check for CORS warnings
   - Note any JavaScript errors

3. **Application Tab:**
   - Check cookies are present for your domain
   - Verify session storage

### 5. Test Authentication Independently

Create a simple test endpoint to verify auth works:

```typescript
// src/app/api/test-auth/route.ts
import { auth } from "@/auth";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await auth();
    return NextResponse.json({
      success: true,
      hasSession: !!session,
      hasUser: !!session?.user,
      userId: session?.user?.id,
      userEmail: session?.user?.email,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
```

Test this endpoint: `GET /api/test-auth`

### 6. Environment Variable Checklist

Ensure these are set in production:

```env
# Authentication
NEXTAUTH_URL=https://your-production-domain.com
NEXTAUTH_SECRET=your-long-secret-string

# UploadThing
UPLOADTHING_TOKEN=eyJ...  # Your base64 JWT token (no quotes)

# Database
DATABASE_URL=your-production-database-url
```

### 7. UploadThing Dashboard Check

1. Go to UploadThing dashboard
2. Verify your app configuration:
   - Correct domain is whitelisted
   - Token is active and valid
   - No usage limits exceeded

## Immediate Action Plan

1. **Deploy the updated code** with enhanced logging
2. **Attempt an upload** in production while monitoring logs
3. **Identify the failure point** using the log patterns above
4. **Apply the specific solution** based on your log output
5. **Test the `/api/test-auth` endpoint** if authentication is suspected

## Report Back

When you've tested, report back with:
1. The exact log output from production
2. Any browser console errors
3. Results from the `/api/test-auth` endpoint
4. Your production environment details (Vercel, AWS, etc.)

This will help pinpoint the exact cause of the 400 error.
