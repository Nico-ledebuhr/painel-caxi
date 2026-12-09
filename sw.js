/* Painel Caxi: funciona offline com a última cópia; com internet sempre busca a versão mais nova. */
const CACHE = 'painel-caxi-v1.1.0';
const ARQUIVOS = ['./', 'index.html', 'css/style.css?v=1.1.0', 'js/main.js?v=1.1.0', 'js/menu.js', 'js/util.js', 'js/store.js', 'js/demo.js', 'js/charts.js',
  'js/analise.js', 'js/dashboard.js', 'js/produtos.js', 'js/estoque.js', 'js/encomendas.js', 'js/conexao.js', 'painel.gs',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => Promise.all(ARQUIVOS.map((u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? c.put(u, r) : null)).catch(() => null))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('painel-caxi') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(url.href, { cache: 'no-store' })
    .then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match(e.request, { ignoreSearch: true }))
      .then((r) => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
