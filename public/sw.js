/* Service Worker do Lead Flow — Web Push. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
