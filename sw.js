const CACHE_NAME = 'ce-portal-v238';
const STATIC_CACHE = 'ce-portal-static-v1';
const ASSETS_TO_CACHE = [
  './index.html',
  './manifest.webmanifest',
  './assets/logo-ce.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-192-maskable.png',
  './assets/icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME && key !== STATIC_CACHE).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Support instant hard reload from application button
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Fast Network-First fetch handler with 2500ms timeout for PWA installability & offline fallback
self.addEventListener('fetch', (event) => {
  // Only intercept GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!url.protocol.startsWith('http')) return;

  // Cache-First for immutable versioned CDN assets (Bootstrap, Icons, Supabase UMD, XLSX)
  if (url.origin === 'https://cdn.jsdelivr.net' && /\/npm\/(bootstrap@5\.3\.8|bootstrap-icons@1\.11\.3|@supabase\/supabase-js@2|xlsx@0\.18\.5)\//i.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(event.request, networkResponse.clone()).catch(() => {});
            }
            return networkResponse;
          });
        })
      )
    );
    return;
  }

  // Let other external cross-origin APIs (Supabase API, Google Fonts, external services) pass through directly
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never intercept explicit hard-reload or remote version manifest checks
  if (url.searchParams.has('_hardReload') || url.pathname.endsWith('/version.json')) {
    return;
  }

  const isNavigation = event.request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html');
  const isCacheFirstStatic =
    !isNavigation && (
      (url.searchParams.has('v') && (url.pathname.endsWith('.js') || url.pathname.endsWith('.css'))) ||
      url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/js/vendor/') ||
      /\.(png|jpg|jpeg|svg|webp|ico|woff2?)$/i.test(url.pathname)
    );

  // Cache-First in persistent STATIC_CACHE for immutable versioned JS/CSS & static assets:
  // survives deploys so only changed ?v= files re-download!
  if (isCacheFirstStatic) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
              cache.put(event.request, networkResponse.clone()).catch(() => {});
            }
            return networkResponse;
          });
        })
      )
    );
    return;
  }

  // Network-first with fast 4000ms timeout for HTML navigation and unversioned files
  const fetchWithTimeout = new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error('Network timeout')), 4000);
    fetch(event.request, isNavigation ? { cache: 'no-store' } : undefined).then((res) => {
      clearTimeout(timeoutId);
      resolve(res);
    }, (err) => {
      clearTimeout(timeoutId);
      reject(err);
    });
  });

  event.respondWith(
    fetchWithTimeout
      .then((networkResponse) => {
        // Cache successful basic responses for same-origin static assets in background
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache).catch(() => {});
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // If slow, offline, or network unreachable, match cache
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html') || caches.match('./');
          }
          return new Response('Rede indisponível (Offline)', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        });
      })
  );
});

// Web Push event listener (triggered from server/edge function or background sync)
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (_) {
      data = { title: 'Embaixada de Cristo', message: event.data.text() };
    }
  }

  const title = data.title || 'Embaixada de Cristo';
  const options = {
    body: data.message || data.body || 'Novo alerta relevante do portal.',
    icon: data.icon || 'assets/logo-ce.png',
    badge: data.badge || 'assets/logo-ce.png',
    data: data.data || { url: data.action_url || './index.html' },
    vibrate: [200, 100, 200],
    tag: data.tag || 'ce-push-' + Date.now(),
    renotify: true
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Click notification handler (brings app to foreground)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './index.html';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url && 'focus' in client) {
          if (client.navigate) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
