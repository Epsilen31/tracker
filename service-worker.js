/* =============================================================================
   PERSONAL LEARNING TRACKER — service-worker.js
   =============================================================================
   PURPOSE:
     - Makes the app installable on Android and desktop (PWA requirement).
     - Caches only the static shell files (HTML, CSS, JS, manifest).
     - NEVER caches authenticated API responses or user data.
     - When offline, serves the cached shell and shows the offline banner
       that is already built into index.html.
     - Any Supabase API request that fails offline is NOT silently swallowed —
       the app's own error handling in app.js will show the user a clear message.

   WHAT IS INTENTIONALLY NOT CACHED:
     - Supabase API calls (https://*.supabase.co/*)
     - Any URL containing an Authorization header
     - The config.js file (credentials must always be fresh)
   ============================================================================= */

'use strict';

const CACHE_NAME    = 'lt-shell-v1';
const SHELL_ASSETS  = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
];

/* -----------------------------------------------------------------------------
   INSTALL — cache static shell
   ----------------------------------------------------------------------------- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // addAll will fail if any asset cannot be fetched.
      // config.js is deliberately excluded because it contains credentials
      // and must always be served fresh from the network.
      return cache.addAll(SHELL_ASSETS);
    })
  );
  // Activate immediately without waiting for existing tabs to close
  self.skipWaiting();
});

/* -----------------------------------------------------------------------------
   ACTIVATE — delete any old caches from previous versions
   ----------------------------------------------------------------------------- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  // Take control of all open tabs immediately
  self.clients.claim();
});

/* -----------------------------------------------------------------------------
   FETCH — network-first for API calls, cache-first for shell assets
   ----------------------------------------------------------------------------- */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Never intercept Supabase API calls — let them go straight to the network.
  //    If the network is unavailable the browser's normal fetch failure will
  //    propagate to app.js, which shows the offline banner and an error toast.
  if (url.hostname.includes('supabase.co')) {
    return; // Fall through to default browser behaviour
  }

  // 2. Never intercept non-GET requests (POST/PATCH/DELETE to any server).
  if (event.request.method !== 'GET') {
    return;
  }

  // 3. Never intercept requests from other origins.
  if (url.origin !== self.location.origin) {
    return;
  }

  // 4. Never intercept config.js (credentials must always be fresh).
  if (url.pathname.endsWith('config.js')) {
    return;
  }

  // 5. For all other same-origin GET requests (shell assets):
  //    Try the network first. If the network fails (offline), serve from cache.
  //    This means users always get the latest shell when online.
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // Update the cache with the latest version while we're at it
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => {
        // Network failed — try cache
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          // If even the cache misses (e.g. a resource we never cached),
          // return the cached index.html so the app shell still loads.
          return caches.match('./index.html');
        });
      })
  );
});
