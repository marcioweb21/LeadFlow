/* Service Worker do LeadFlow: app instalável, página offline e Web Push.
 * Não guarda páginas nem dados da conta: só a tela "sem internet" e o ícone. */

const OFFLINE_CACHE = "leadflow-offline-v1";
const OFFLINE_URL = "/offline.html";
const OFFLINE_ASSETS = [OFFLINE_URL, "/pwa-maskable-192.png?v=3"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.addAll(OFFLINE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== OFFLINE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Só as navegações (abrir uma página): tenta a rede; se não houver conexão,
// mostra a página offline. Demais pedidos seguem direto para a rede.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.mode !== "navigate") return;
  event.respondWith(
    fetch(req).catch(async () => {
      const cache = await caches.open(OFFLINE_CACHE);
      return (await cache.match(OFFLINE_URL)) || Response.error();
    }),
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { title: "Lead Flow", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "Lead Flow";
  const options = {
    body: payload.body || "",
    icon: "/pwa-192-v2.png",
    badge: "/pwa-192-v2.png",
    tag: payload.tag || "leadflow",
    renotify: true,
    requireInteraction: payload.priority === "urgent",
    data: { url: payload.url || "/inicio", notificationId: payload.notificationId || null },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/inicio";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) return client.navigate(target);
          return undefined;
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
