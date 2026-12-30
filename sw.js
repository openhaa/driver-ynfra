// Guarda só os arquivos do site (abre rápido e com internet fraca). Os dados vêm sempre do Supabase.
const VERSAO = 'dryver-v45';
const ARQUIVOS = ['./', 'index.html', 'styles.css', 'mapa.css', 'tags.css', 'tutorial.css', 'config.js', 'manifest.webmanifest',
  'js/app.js', 'js/regras.js', 'js/tags.js', 'js/olho.js', 'js/dados.js', 'js/paradas.js', 'js/rota.js', 'js/versao.js', 'js/mapa.js', 'js/orcamentos.js', 'js/manutencao.js', 'js/carro.js', 'js/pdf.js', 'js/comprovantes.js', 'js/avisos.js', 'js/tutorial.js', 'js/tutorial-textos.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'js/calculo.js', 'js/coleta.js', 'js/pedagios.js', 'vendor/supabase.js', 'assets/icon-192.png', 'assets/apple-touch-icon.png', 'assets/marca.png', 'assets/wordmark.png', 'assets/tarifometro.svg'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    // no-cache: confirma com o servidor antes de usar a cópia do navegador, que pode ser da versão antiga.
    fetch(e.request, { cache: 'no-cache' }).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
// Avisos do carro (função "avisos" do Supabase).
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json(); } catch { /* sem texto */ }
  e.waitUntil(self.registration.showNotification(m.titulo || 'dryver', { body: m.corpo || '', icon: 'assets/icon-192.png', badge: 'assets/icon-192.png', data: { url: m.url || '/#carro' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/#carro', location.origin).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const c = l.find((z) => new URL(z.url).pathname === '/');  // não tira a pessoa do painel
    return c ? c.focus().then(() => c.navigate(url)).catch(() => clients.openWindow(url)) : clients.openWindow(url);
  }));
});
