# Maroc Affiliate

## Offline / PWA testing locally

`next-pwa` intentionally disables itself during `pnpm dev` so your dev server stays fast. To debug the warehouse POS offline experience you need to opt in:

1. Add the following switches to `.env.local` (or `.env`) and restart the dev server:

   ```ini
   ENABLE_PWA_DEV=true
   NEXT_PUBLIC_ENABLE_PWA_DEV=true
   ```

   The first flag tells the Next.js build step to emit `sw.js`; the second one allows the `ServiceWorkerRegister` client component to register it in the browser.

2. Run `pnpm dev` again and load `http://localhost:3000/en/dashboards/warehouse/pos` once while you are online so the service worker can install and precache the `/offline` fallback.
3. Open Chrome DevTools → Application → Service Workers and confirm `/sw.js` is “Activated and running”. If you previously tested without these flags, click “Unregister” to remove any stale workers before refreshing.
4. Toggle the “Offline” checkbox (or set the Network throttling profile to _Offline_) and refresh. You should now see the custom offline page instead of Chrome’s default dinosaur page.

Reference: the `ENABLE_PWA_DEV` override is recommended by the [next-pwa documentation](https://github.com/shadowwalker/next-pwa#on-demand-pwa-in-development) for on-demand service-worker debugging.

> **Troubleshooting:** if DevTools shows `importScripts` failing because `fallback-*.js` is “behind a redirect”, restart the dev server after pulling the latest middleware changes. The middleware now whitelists `sw.js`, `workbox-*.js`, and `fallback-*.js`, so the worker can download them without being intercepted.

> **New worker not controlling immediately?** We disabled `skipWaiting`/`clientsClaim` to avoid Chrome’s `InvalidStateError`. After restarting `pnpm dev`, open DevTools → Application → Service Workers, click **Unregister** for existing entries, reload once while online, and the fresh worker will take over on the next navigation (including offline refreshes).
