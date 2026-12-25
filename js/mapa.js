// Mapa da rota (Leaflet + OpenStreetMap): mostra onde cada endereço caiu e o caminho calculado.
// Usado no Tarifômetro, no lançamento de corrida e no painel.
import { nomeDoPonto, lePonto, mesmoNome, pontoSalvo } from './rota.js';
const url = (a) => new URL('../' + a, import.meta.url).href;  // o painel fica em outra pasta
const estilo = (a) => { if (!document.querySelector(`link[href="${url(a)}"]`)) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url(a) })); };
let carregando = null;
const carrega = () => (carregando ||= new Promise((ok, erro) => {
  estilo('vendor/leaflet/leaflet.css');
  document.head.append(Object.assign(document.createElement('script'), { src: url('vendor/leaflet/leaflet.js'), onload: () => ok(window.L), onerror: () => { carregando = null; erro(new Error('O mapa não abriu.')); } }));
}));

// Link para comparar a mesma rota no Google Maps.
export function linkGoogle(pontos) {
  const c = (p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`, meio = pontos.slice(1, -1).map(c).join('|');
  return 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', origin: c(pontos[0]), destination: c(pontos.at(-1)), ...(meio ? { waypoints: meio } : {}), travelmode: 'driving' });
}

// aoMover(i, { lat, lng }): a pessoa arrastou o pino i. aoEscolher(trecho, opcao): tocou em outro caminho.
function criaMapa(caixa, { aoMover, aoEscolher }) {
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
    mapa.fitBounds(camada.getBounds(), { paddingTopLeft: [56, 46], paddingBottomRight: [28, 28], maxZoom: 16, animate: false });
  }
  const some = () => { vez++; caixa.hidden = true; };
  return { desenha, some };
}

export function somaTrechos(ts) {
  const s = (k) => ts.reduce((n, t) => n + (t[k] ?? t.minutos), 0);
  return { km: s('km'), minutos: s('minutos'), livre: s('livre'), previsto: ts.every((t) => t.previsto) };
}

// Mapa + escolha do caminho, dentro de raiz (um <div> vazio).
// lugares() = [{ campo, rotulo, ponto }] na ordem da rota. aoMoverPino(): um lugar mudou, busque a rota de novo.
// aoTrocarCaminho(rota): rota.trechos e rota.ida já vêm com o caminho escolhido. aoPedir(): tocou em "Ver a rota no mapa".
let serie = 0;
// salvos(): lugares já salvos. aoSalvar({ nome, endereco, lat, lng }, antigo): guarda e devolve o lugar com id.
export function criaConferencia(raiz, { lugares, aoMoverPino, aoTrocarCaminho, aoPedir, salvos = () => [], aoSalvar }) {
  estilo('mapa.css');
  const id = 'cam' + ++serie;
  raiz.classList.add('confere');
  raiz.innerHTML = '<button type="button" class="confere-ver" hidden>Ver a rota no mapa</button><div class="mapa" role="region" aria-label="Mapa da rota" hidden></div><div class="confere-c" hidden></div>';
  const [ver, caixa, cam] = raiz.children;
  let rota = null;
  ver.onclick = () => { ver.hidden = true; aoPedir?.(); };
  const mapa = criaMapa(caixa, {
    aoMover: (i, p) => {
      const l = lugares()[i]; if (!l) return;
      const ls = [...(l.ponto?.lugares || []).filter((x) => !x.marcado), { nome: nomeDoPonto(p), ...p, marcado: true }];
      l.ponto = { texto: l.campo.value.trim(), lugares: ls, i: ls.length - 1 }; aoMoverPino();
    },
    aoEscolher: (i, k) => escolhe(i, k),
  });
  function escolhe(i, k) {
    const t = rota?.trechos[i], o = t?.opcoes[k]; if (!o) return;
    rota.trechos[i] = { ...o, opcoes: t.opcoes }; rota.ida = somaTrechos(rota.trechos);
    aoTrocarCaminho(rota); mostra(rota);
  }
  // r = { pontos, trechos, ida }
  function mostra(r) {
    rota = r; ver.hidden = true;
    const n = r.trechos.length, ls = lugares(), dedo = matchMedia('(pointer: coarse)').matches;
    mapa.desenha(r.pontos.map((p, i) => ({ ...p, rotulo: ls[i]?.rotulo || '' })), r.trechos).catch(() => {});
    cam.innerHTML = `<p>Confira os pinos: A é a origem e B é o destino final. Se um estiver errado, arraste para o lugar certo.${dedo ? ' Use dois dedos para mover o mapa.' : ''} <a target="_blank" rel="noopener">Comparar no Google Maps</a></p>`
      + r.trechos.map((t, i) => (t.opcoes?.length > 1 ? `<fieldset><legend>Caminho${n > 1 ? ` do trecho ${i + 1}` : ''}</legend>${t.opcoes.map((o, k) =>
        `<label><input type="radio" name="${id}_${i}" value="${k}" ${o.linha === t.linha ? 'checked' : ''}><span>${o.km.toFixed(1).replace('.', ',')} km · ${Math.round(o.minutos)} min</span></label>`).join('')}</fieldset>` : '')).join('');
    cam.querySelector('a').href = linkGoogle(r.pontos);
    cam.querySelectorAll('input').forEach((e) => { e.onchange = () => escolhe(+e.name.split('_')[1], +e.value); });
    if (aoSalvar) poeSalvar(r, ls);
    cam.hidden = false;
  }
  // "Salvar um lugar com nome": abre sozinho quando um pino foi arrastado.
  function poeSalvar(r, ls) {
    const livres = r.pontos.map((p, i) => ({ p, i, l: ls[i] })).filter((x) => x.l && !x.p.salvo);
    if (!livres.length) return;
    const det = document.createElement('details'); det.className = 'confere-s';
    det.innerHTML = '<summary>Salvar um lugar com nome</summary><select aria-label="Lugar para salvar"></select><div><input type="text" maxlength="60" autocomplete="off" placeholder="ex.: Sítio Santana" aria-label="Nome do lugar"><button type="button">Salvar</button></div><p role="status"></p>';
    const [sel, nome, bt, diz] = ['select', 'input', 'button', 'p'].map((s) => det.querySelector(s));
    sel.append(...livres.map((x) => new Option(`${x.l.rotulo}: ${x.p.nome}`, x.i)));
    const doPino = livres.find((x) => x.p.marcado), escolhido = () => livres.find((x) => x.i === +sel.value);
    // Arrastou o pino de um lugar que já tinha nome: sugere o mesmo nome, para corrigir o ponto dele.
    const sugere = () => { const t = escolhido().l.campo.value.trim(); nome.value = salvos().find((s) => mesmoNome(s.nome, t))?.nome || ''; diz.textContent = ''; };
    if (doPino) { sel.value = doPino.i; det.open = true; }
    sugere(); sel.onchange = sugere;
    let trocar = '';
    nome.oninput = () => { trocar = diz.textContent = ''; };
    nome.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); bt.click(); } };
    bt.onclick = async () => {
      const { p, i, l } = escolhido(), n = nome.value.trim();
      if (!n || lePonto(n)) { diz.textContent = 'Dê um nome ao lugar, como "Sítio Santana".'; return; }
      const antigo = salvos().find((s) => mesmoNome(s.nome, n));
      if (antigo && trocar !== n) { trocar = n; diz.textContent = `"${antigo.nome}" já existe. Toque em Salvar de novo para trocar o ponto dele.`; return; }
      bt.disabled = true;
      try {
        const s = await aoSalvar({ nome: n, endereco: p.nome, lat: p.lat, lng: p.lng }, antigo);
        const novo = pontoSalvo(s);
        l.campo.value = s.nome; l.ponto = { texto: s.nome, lugares: [novo], i: 0 };
        l.achado.replaceChildren(new Option(novo.nome, 0)); r.pontos[i] = novo;
        if (rota !== r) return;
        mostra(r);
        const ok = document.createElement('p'); ok.setAttribute('role', 'status'); ok.textContent = `"${s.nome}" salvo. Da próxima vez, é só escolher esse nome na origem ou no destino.`; cam.append(ok);
      } catch (e) { diz.textContent = e.message || 'Não foi possível salvar.'; bt.disabled = false; }
    };
    cam.append(det);
  }
  const some = () => { rota = null; mapa.some(); cam.hidden = ver.hidden = true; };
  const convida = () => { if (!rota) ver.hidden = false; };
  return { mostra, some, convida };
}
