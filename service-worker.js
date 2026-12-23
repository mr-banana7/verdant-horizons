// Network-first for the app's own files, with an offline fallback.
// FIO requests (another origin) are never intercepted or cached.
const CACHE = "verdant-horizons-v66";
const STATIC = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./css/style.css",
  "./js/main.js",
  "./js/context-header.js",
  "./js/home-preferences.js",
  "./js/home-settings-view.js",
  "./js/operational-model.js",
  "./js/operational-view.js",
  "./js/api.js",
  "./js/balance.js",
  "./js/ledger.js",
  "./js/inventory.js",
  "./js/inventory-scope.js",
  "./js/shopping-list.js",
  "./js/shopping-view.js",
  "./js/warehouses.js",
  "./js/fio.js",
  "./js/fx.js",
  "./js/history.js",
  "./js/markets.js",
  "./js/nav.js",
  "./js/production.js",
  "./js/queues.js",
  "./js/ticker.js",
  "./js/workforce-domain.js",
  "./js/production-events.js",
  "./js/stock-forecast.js",
  "./js/recipe-economics.js",
  "./js/ships.js",
  "./js/structures.js",
  "./js/alerts.js",
  "./js/background.js",
  "./js/notify.js",
  "./js/notifyView.js",
  "./js/updates.js",
  "./js/version.js",
  "./js/profiles.js",
  "./js/state.js",
  "./js/store.js",
  "./js/util.js",
  "./js/queue-format.js",
  "./js/workforce-view.js",
  "./js/queue-model.js",
  "./js/queue-cards.js",
  "./js/queue-notifications.js",
  "./js/profile-form.js",
  "./js/production-cards.js",
  "./js/recipe-ranking.js",
  "./css/foundation.css",
  "./css/market-tables.css",
  "./css/production.css",
  "./css/company.css",
  "./css/queues.css",
  "./css/balance-fio-home.css",
  "./css/responsive.css",
  "./css/navigation.css",
  "./css/market-views.css",
  "./css/production-more.css",
  "./css/notifications-workforce.css",
  "./css/topbar-updates.css",
  "./css/compact-cards.css",
  "./css/warehouses.css",
  "./js/data-values.js",
  "./js/storage-json.js",
  "./js/storage-keys.js",
  "./js/inventory-schema.js",
  "./js/fio-snapshot.js",
  "./js/company-background.js",
  "./js/fio-ships.js",
  "./js/fio-access.js",
  "./js/fio-company.js",
  "./js/fio-session.js",
  "./js/recipe-data.js",
  "./js/market-cache.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(STATIC))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("verdant-")).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// M85: identify the controller, not just the presence of the new cache.
self.addEventListener("message", (e) => {
  if (e.data === "verdant-cache-version" && e.ports[0]) e.ports[0].postMessage(CACHE);
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    // Bind reads/writes to this worker's cache. Never mix resources from old versions.
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(e.request);
      if (response.ok) {
        try { await cache.put(e.request, response.clone()); }
        catch (err) { console.warn("Cache update failed", err); }
      }
      return response;
    } catch (err) {
      const cached = await cache.match(e.request, { ignoreSearch: true });
      if (cached) return cached;
      throw err;
    }
  })());
});
