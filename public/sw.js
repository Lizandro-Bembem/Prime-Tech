/* Prime Tech — Service Worker
 * - Pré-cache do shell (offline, ícones)
 * - Navegação: rede primeiro, com fallback para cache e página offline
 * - Estáticos do Next (/_next/static): cache primeiro (imutáveis)
 * - Imagens: stale-while-revalidate com limite
 * - Web Push: exibe notificações mesmo com o app fechado
 * - Atualização: nova versão aguarda até o usuário tocar em "Atualizar"
 */
const VERSION = "pt-v1.0.1";
const SHELL = `${VERSION}-shell`;
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const IMAGES = `${VERSION}-images`;
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/icons/badge-96.png", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data && event.data.type === "CLEAR_PAGES") caches.delete(PAGES);
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // API, autenticação e painel: sempre direto da rede, sem cache.
  // Navegações precisam usar o preloadResponse; senão o navegador envia a requisição
  // DUAS vezes e links de uso único (confirmação/recuperação) seriam invalidados.
  if (url.origin === self.location.origin && (/^\/(api|auth|admin)\//.test(url.pathname) || url.pathname === "/admin")) {
    if (req.mode === "navigate") {
      event.respondWith((async () => (await event.preloadResponse) || fetch(req))());
    }
    return;
  }
  if (url.hostname.endsWith(".supabase.co") && !url.pathname.includes("/storage/v1/object/public/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const preload = await event.preloadResponse;
          const res = preload || (await fetch(req));
          // Páginas com dados pessoais não ficam no cache do dispositivo
          const privatePage = /^\/(conta|entrar|cadastro|recuperar-senha|redefinir-senha)/.test(url.pathname);
          if (res.ok && url.origin === self.location.origin && !privatePage) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy)).then(() => trim(PAGES, 40));
          }
          return res;
        } catch {
          const cached = await caches.match(req);
          return cached || (await caches.match(OFFLINE_URL));
        }
      })(),
    );
    return;
  }

  if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  const isImage = req.destination === "image" || url.pathname.startsWith("/_next/image");
  if (isImage) {
    event.respondWith(
      caches.open(IMAGES).then(async (cache) => {
        const hit = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok || res.type === "opaque") {
              cache.put(req, res.clone()).then(() => trim(IMAGES, 120));
            }
            return res;
          })
          .catch(() => hit);
        return hit || network;
      }),
    );
  }
});

// ---------- Web Push ----------
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Prime Tech", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Prime Tech";
  const options = {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    image: data.image || undefined,
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: data.url || "/notificacoes" },
    vibrate: [80, 40, 80],
    lang: "pt-BR",
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/notificacoes", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          await client.focus();
          if ("navigate" in client) return client.navigate(target);
          return;
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});

// Se o navegador trocar a inscrição, registra a nova automaticamente
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const old = event.oldSubscription;
      const opts = old && old.options ? old.options : null;
      if (!opts) return;
      const sub = await self.registration.pushManager.subscribe(opts);
      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON(), replaces: old ? old.endpoint : null }),
      });
    })(),
  );
});
