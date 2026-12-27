// Avisos com o aplicativo fechado. Este arquivo roda dentro do service worker.
self.addEventListener("push", event => {
  let body = "Abra o fyt para ver o lembrete.";
  try { body = event.data.json().body || body; } catch { /* sem texto, vale o aviso padrão */ }
  event.waitUntil(self.registration.showNotification("fyt", { body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: "fyt-aplicacao", data: { url: "/tratamento" } }));
});
self.addEventListener("notificationclick", event => {
  const url = event.notification.data?.url;
  if (!url) return;
  event.notification.close();
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open) { await open.focus(); if ("navigate" in open) await open.navigate(url).catch(() => undefined); }
    else await self.clients.openWindow(url);
  })());
});
