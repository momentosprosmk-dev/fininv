var CACHE_NAME = 'fininv-v13';
var CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/sobre/',
  '/sobre/index.html',
  '/tyc/',
  '/tyc/index.html',
  '/recursos/html/global/header.html',
  '/recursos/html/global/footer.html',
  '/recursos/html/tyc/banner.html',
  '/recursos/html/tyc/tyc.html',
  '/recursos/css/global/base.css',
  '/recursos/css/global/header.css',
  '/recursos/css/global/footer.css',
  '/recursos/css/modales/modales.css',
  '/recursos/css/resumen/movil.css',
  '/recursos/css/resumen/pc.css',
  '/recursos/css/movimientos/movil.css',
  '/recursos/css/movimientos/pc.css',
  '/recursos/css/cierres/movil.css',
  '/recursos/css/cierres/pc.css',
  '/recursos/css/inversiones/movil.css',
  '/recursos/css/inversiones/pc.css',
  '/recursos/css/sobre/sobre.css',
  '/recursos/css/tyc/banner.css',
  '/recursos/css/tyc/base.css',
  '/recursos/css/tyc/contenedor.css',
  '/recursos/css/tyc/footer.css',
  '/recursos/css/tyc/tyc_base.css',
  '/recursos/css/tyc/tyc_footer.css',
  '/recursos/css/tyc/tyc_scroll.css',
  '/recursos/js/global/gateway.js',
  '/recursos/js/global/format.js',
  '/recursos/js/global/storage.js',
  '/recursos/js/global/accounting.js',
  '/recursos/js/global/investments.js',
  '/recursos/js/global/googleSheets.js',
  '/recursos/js/global/copyright.js',
  '/recursos/js/global/pwa.js',
  '/recursos/js/global/appState.js',
  '/recursos/js/resumen/resumenView.js',
  '/recursos/js/movimientos/movimientosView.js',
  '/recursos/js/cierres/cierresView.js',
  '/recursos/js/inversiones/inversionesView.js',
  '/recursos/js/prestamos/prestamosView.js',
  '/recursos/js/reembolsos/reembolsosView.js',
  '/recursos/js/modales/datePicker.js',
  '/recursos/js/modales/movementModal.js',
  '/recursos/js/modales/accountsModal.js',
  '/recursos/js/modales/googleModal.js',
  '/recursos/js/modales/usersModal.js',
  '/recursos/js/modales/investmentModal.js',
  '/recursos/js/modales/loanModal.js',
  '/recursos/js/modales/reimbursementModal.js',
  '/recursos/js/modales/resetModal.js',
  '/recursos/js/modales/awarenessModal.js',
  '/recursos/js/tyc/banner.js',
  '/recursos/js/tyc/control.js',
  '/recursos/js/tyc/enlaces.js',
  '/recursos/js/tyc/validador.js',
  '/recursos/media/global/pwa_fininv_256x256.png',
  '/recursos/media/global/favicon_fininv.png',
  '/recursos/media/global/favicon_fininv.ico',
  '/recursos/media/global/fininv_logo.avif'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(
        CORE_ASSETS.map(function (asset) {
          return cache.add(new Request(asset, { cache: 'reload' })).catch(function () { return null; });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);

  // Cache-first con actualización para fuentes e iconos CDN (FontAwesome)
  if (url.origin === 'https://cdnjs.cloudflare.com') {
    event.respondWith(
      caches.match(req).then(function (cached) {
        var netFetch = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var clone = res.clone();
            caches.open(CACHE_NAME).then(function (cache) { cache.put(req, clone); });
          }
          return res;
        }).catch(function () { return cached; });
        return cached || netFetch;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Network-first con revalidación (no-cache) para traer siempre estilos y JS actualizados desde la web
  event.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var clone = res.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(req, clone);
        });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (req.mode === 'navigate') {
          if (url.pathname.indexOf('/sobre') === 0) return caches.match('/sobre/index.html');
          if (url.pathname.indexOf('/tyc') === 0) return caches.match('/tyc/index.html');
          return caches.match('/index.html');
        }
        return undefined;
      });
    })
  );
});
