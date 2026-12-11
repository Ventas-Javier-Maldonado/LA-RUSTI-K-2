const CACHE_NAME = "rustik-food-v9";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./images/logo-rustik.png",
  "./images/fondo-rustik.jpg",
  "./images/icons/icon-192.png",
  "./images/icons/icon-512.png",
  "./images/productos/promo-miercoles.jpg",
  "./images/productos/promo-jueves.jpg",
  "./images/productos/promo-viernes.jpg",
  "./images/productos/promo-sabados-domingos.jpg",
  "./music/rustik.mp3"
];

const APP_SCOPE = self.registration.scope;

/* INSTALACIÓN */
self.addEventListener("install", event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      const files = FILES_TO_CACHE.map(path => {
        return new URL(path, APP_SCOPE).href;
      });

      await Promise.all(
        files.map(async url => {
          try {
            const response = await fetch(url);

            if (response.ok) {
              await cache.put(url, response);
            }
          } catch (error) {
            console.warn("No se pudo guardar en caché:", url);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

/* ACTIVACIÓN */
self.addEventListener("activate", event => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames
          .filter(name =>
            name.startsWith("rustik-food-") &&
            name !== CACHE_NAME
          )
          .map(name => caches.delete(name))
      );

      await self.clients.claim();
    })()
  );
});

/* PETICIONES */
self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (!url.href.startsWith(APP_SCOPE)) return;

  // No intervenir en páginas administrativas ni operativas.
  // Evita que una navegación interna sustituya index.html en la caché pública.
  const pageName = url.pathname.split("/").pop();
  if ([
    "admin.html",
    "mi-negocio.html",
    "empleados.html",
    "asistencia.html",
    "sesion-operativa.html",
    "activar-cuenta.html",
    "caja.html"
  ].includes(pageName)) return;

  // Navegación pública: primero red, después respaldo local.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(
              new URL("./index.html", APP_SCOPE).href,
              response.clone()
            );
          }

          return response;
        } catch (error) {
          const cache = await caches.open(CACHE_NAME);
          const fallback = await cache.match(
            new URL("./index.html", APP_SCOPE).href
          );

          return fallback || Response.error();
        }
      })()
    );

    return;
  }

  // Recursos previamente definidos: caché primero.
  const cachedFile = FILES_TO_CACHE.some(path => {
    return new URL(path, APP_SCOPE).href === url.href;
  });

  if (!cachedFile) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);

      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok) {
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return Response.error();
      }
    })()
  );
});