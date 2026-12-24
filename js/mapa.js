// Mapa da rota (Leaflet + OpenStreetMap): mostra onde cada endereço caiu e o caminho calculado.
let carregando = null;
const carrega = () => (carregando ||= new Promise((ok, erro) => {
  const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/leaflet/leaflet.css' });
  const js = Object.assign(document.createElement('script'), { src: 'vendor/leaflet/leaflet.js', onload: () => ok(window.L), onerror: () => { carregando = null; erro(new Error('O mapa não abriu.')); } });
  document.head.append(css, js);
}));

// Link para comparar a mesma rota no Google Maps.
export function linkGoogle(pontos) {
  const c = (p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`, meio = pontos.slice(1, -1).map(c).join('|');
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', origin: c(pontos[0]), destination: c(pontos.at(-1)), ...(meio ? { waypoints: meio } : {}), travelmode: 'driving' });
}

// aoMover(i, { lat, lng }): a pessoa arrastou o pino i. aoEscolher(trecho, opcao): tocou em outro caminho.
export function criaMapa(caixa, { aoMover, aoEscolher }) {
  let mapa = null, camada = null, vez = 0;
  async function desenha(pontos, trechos) {
    const v = ++vez, L = await carrega();
    if (v !== vez || !caixa.isConnected) return;
    caixa.hidden = false;
    if (!mapa) {
      // No celular, um dedo rola a folha e dois dedos movem o mapa.
      mapa = L.map(caixa, { zoomSnap: 0.5, scrollWheelZoom: false, dragging: !matchMedia('(pointer: coarse)').matches });
      mapa.attributionControl.setPrefix(false);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(mapa);
      camada = L.featureGroup().addTo(mapa);
    }
    camada.clearLayers();
    const giro = (l) => l.map(([lng, lat]) => [lat, lng]);
    trechos.forEach((t, i) => t.opcoes?.forEach((o, k) => {
      if (o.linha === t.linha || !o.linha) return;
      L.polyline(giro(o.linha), { color: '#6b7280', weight: 6, opacity: 0.75 }).on('click', () => aoEscolher(i, k)).addTo(camada);
    }));
    trechos.forEach((t) => { if (t.linha) L.polyline(giro(t.linha), { color: '#5a12c8', weight: 5, opacity: 0.9, interactive: false }).addTo(camada); });
    pontos.forEach((p, i) => {
      const letra = i === 0 ? 'A' : i === pontos.length - 1 ? 'B' : String(i);
      const m = L.marker([p.lat, p.lng], { draggable: true, autoPan: true, title: p.rotulo, alt: p.rotulo, zIndexOffset: 100 * i,
        icon: L.divIcon({ className: 'pino', html: `<span><b>${letra}</b></span>`, iconSize: [30, 38], iconAnchor: [15, 37] }) });
      m.on('dragend', () => { const g = m.getLatLng(); aoMover(i, { lat: g.lat, lng: g.lng }); });
      m.addTo(camada);
    });
    mapa.invalidateSize();
    mapa.fitBounds(camada.getBounds(), { paddingTopLeft: [28, 46], paddingBottomRight: [28, 28], maxZoom: 16, animate: false });
  }
  const some = () => { vez++; caixa.hidden = true; };
  return { desenha, some };
}
