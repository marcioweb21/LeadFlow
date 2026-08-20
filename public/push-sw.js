/* LeadFlow — service worker exclusivo de mensagens push.
   Não faz cache de app shell; apenas recebe push e abre a tela correspondente. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "LeadFlow", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "LeadFlow";
  const options = {
    body: payload.body || "",
    icon: "/leadflow-icon.png",
    badge: "/leadflow-icon.png",
    tag: payload.tag || payload.id || undefined,
    renotify: Boolean(payload.tag || payload.id),
    requireInteraction: payload.priority === "critical",
    data: {
      url: payload.url || "/dashboard",
      id: payload.id || null,
    },
    actions: payload.actionLabel ? [{ action: "open", title: payload.actionLabel }] : [],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/dashboard";

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clientList) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) {
            try {
              await client.navigate(target);
            } catch {
              /* ignora navegação bloqueada */
            }
          }
          return;
        }
      }
      if (self.clients.openWindow) await self.clients.openWindow(target);
    })(),
  );
});
