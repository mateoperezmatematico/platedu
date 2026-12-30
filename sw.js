const CACHE_NAME = 'platedu-geo-v14';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/styles/main.css',
  './src/main.js',
  './src/services/dataLoader.js',
  './src/services/storage.js',
  './src/services/pwaInstall.js',
  './src/components/HomeView.js',
  './src/components/MapCanvas.js',
  './src/components/InfoPanel.js',
  './src/components/QuizView.js',
  './src/data/catalog.js',
  './src/data/venezuela.json',
  './src/data/venezuela.data.js',
  './src/data/suramerica.json',
  './src/data/suramerica.data.js',
  './src/data/norte-centro-america.json',
  './src/data/norte-centro-america.data.js',
  './src/data/europa.json',
  './src/data/europa.data.js',
  './src/data/africa.json',
  './src/data/africa.data.js',
  './src/data/asia.json',
  './src/data/asia.data.js',
  './src/data/oceania.json',
  './src/data/oceania.data.js',
  './src/assets/flags/venezuela/VEN_NATIONAL.webp',
  './src/assets/coats/venezuela/VEN_NATIONAL.webp',
  './src/assets/icons/platedu-icon.webp',
  './src/assets/icons/platedu-icon-192.png',
  './src/assets/icons/platedu-icon-maskable-512.png',
  './src/assets/icons/platedu-icon.png',
];

function resolveScopedUrls(paths) {
  const scope = self.registration?.scope || self.location.href;
  return paths.map((p) => new URL(p, scope).href);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const urls = resolveScopedUrls(CORE_ASSETS);
      await Promise.allSettled(
        urls.map((url) =>
          fetch(url, { cache: 'no-cache' }).then((res) => {
            if (res && res.ok) {
              return cache.put(url, res);
            }
            return undefined;
          })
        )
      );
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreVary: true });

  const networkPromise = fetch(request)
    .then((response) => {
      if (response && response.ok && response.status === 200) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }
  return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
}

async function networkFirst(request, isNavigation) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) {
      return cached;
    }
    if (isNavigation) {
      const fallbackIndex = await cache.match(resolveScopedUrls(['./index.html'])[0], {
        ignoreVary: true,
      });
      if (fallbackIndex) {
        return fallbackIndex;
      }
    }
    return new Response('Sin conexión y recurso no disponible en caché.', {
      status: 503,
      statusText: 'Service Unavailable',
    });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/@') || url.searchParams.has('t')) return;

  if (
    (url.pathname.includes('/assets/flags/') ||
      url.pathname.includes('/assets/coats/') ||
      url.pathname.includes('/assets/icons/')) &&
    (url.pathname.endsWith('.webp') ||
      url.pathname.endsWith('.png') ||
      url.pathname.endsWith('.ico') ||
      url.pathname.endsWith('.svg'))
  ) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  event.respondWith(networkFirst(request, request.mode === 'navigate'));
});
