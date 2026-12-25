// Endereços e rotas (km, minutos e caminho). Usado no site e no painel.
export function comPrazo(p, ms = 15000, msg = 'O servidor demorou para responder. Verifique a internet e tente de novo.') {
  let t; const prazo = new Promise((_, e) => { t = setTimeout(() => e(new Error(msg)), ms); });
  return Promise.race([p, prazo]).finally(() => clearTimeout(t));
}

// Itu: lugares da região aparecem primeiro na busca.
const PERTO = { lat: -23.264, lng: -47.299 };

// Coordenada colada do Google Maps: 23°11'44.8"S 47°21'46.8"W, -23.1957, -47.3630 ou um link com @lat,lng.
export function lePonto(texto) {
  const t = String(texto || '').trim(), n = (s) => +s.replace(',', '.');
  const monta = (lat, lng) => (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null);
  if (/^https?:/i.test(t)) {
    const u = (() => { try { return decodeURIComponent(t); } catch { return t; } })();
    const m = u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || u.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/) || u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    return m ? monta(+m[1], +m[2]) : null;
  }
  const G = `(\\d{1,3})\\s*[°º]\\s*(?:(\\d{1,2})\\s*['’′]\\s*)?(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*(?:"|”|″|''|’’)\\s*)?`;
  const g = t.match(new RegExp(`^${G}([NS])[\\s,;]*${G}([EWLO])$`, 'i'));
  if (g) {
    const grau = (a, b, c, neg) => (+a + +(b || 0) / 60 + (c ? n(c) : 0) / 3600) * (neg ? -1 : 1);
    return monta(grau(g[1], g[2], g[3], /s/i.test(g[4])), grau(g[5], g[6], g[7], /[wo]/i.test(g[8])));
  }
  const d = t.match(/^\(?(-?\d{1,3}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})\)?$/) || t.match(/^\(?(-?\d{1,3},\d{3,})\s*[;\s]\s*(-?\d{1,3},\d{3,})\)?$/);
  return d ? monta(n(d[1]), n(d[2])) : null;
}
export const nomeDoPonto = (p) => `Ponto no mapa (${p.lat.toFixed(5)}, ${p.lng.toFixed(5)})`;

// "Rodocenter, Av. X, Itu": o resultado que tem o nome digitado antes da vírgula vem antes de um ponto qualquer da avenida.
const simples = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function poeNomeAntes(q, lugares) {
  const nome = simples(q.split(/,| - /)[0]).trim(), tem = (l) => simples(l.nome).includes(nome);
  return q.trim().length > nome.length && nome.length > 3 && lugares.length ? [...lugares.filter(tem), ...lugares.filter((l) => !tem(l))] : lugares;
}

// Escolhe entre os caminhos: o mais rápido, a não ser que outro mais curto custe pouco tempo a mais
// (até 1 min por km poupado, e no máximo 3 min ou 5% do tempo). Evita dobrar os km para ganhar 1 minuto.
export function escolheRota(rotas) {
  const rapida = rotas.reduce((a, b) => (b.minutos < a.minutos ? b : a));
  const boa = rotas.filter((r) => { const a = r.minutos - rapida.minutos; return r === rapida || (a <= rapida.km - r.km && a <= Math.max(3, rapida.minutos * 0.05)); })
    .reduce((a, b) => (b.km < a.km ? b : a));
  const opcoes = [boa];
  for (const r of rotas) if (!opcoes.some((o) => Math.abs(o.km - r.km) < 0.5 && Math.abs(o.minutos - r.minutos) < 3)) opcoes.push(r);
  return opcoes;
}

// Lugar salvo com nome { id, nome, endereco, lat, lng } -> ponto como os da busca.
export const pontoSalvo = (s) => ({ nome: [s.nome, s.endereco].filter(Boolean).join(' · '), lat: s.lat, lng: s.lng, salvo: s.id });
export const mesmoNome = (a, b) => simples(a).trim() === simples(b).trim();

// sb: cliente do Supabase (para a função "rota") ou null. salvos(): lugares salvos; o nome exato vale antes de qualquer busca.
export function criaRota(sb, salvos = () => []) {
  // Função "rota" (TomTom, trânsito previsto). Devolve null quando não está ativa ou falhou: aí vale o OpenStreetMap.
  let rotaAtiva = !!sb;
  async function funcaoRota(corpo) {
    if (!rotaAtiva) return null;
    try {
      const { data, error } = await comPrazo(sb.functions.invoke('rota', { body: corpo }), 12000);
      if (data?.semChave || error?.context?.status === 404 && !(await error.context.json().catch(() => null))?.erro) { rotaAtiva = false; return null; }
      return error || data?.erro ? null : data;
    } catch { return null; }
  }
  async function buscarLugares(q, perto) {
    const s = salvos().find((x) => mesmoNome(x.nome, q));
    if (s) return [pontoSalvo(s)];
    const p = lePonto(q);
    if (p) return [{ nome: nomeDoPonto(p), ...p }];
    if (/^https?:/i.test(q.trim())) throw new Error('Não consigo abrir esse link. No Google Maps, segure o dedo no lugar e copie os números da coordenada.');
    const t = await funcaoRota({ tipo: 'lugares', q, perto });
    if (t?.lugares?.length) return poeNomeAntes(q, t.lugares);
    const d = 0.8, viewbox = perto ? `&viewbox=${perto.lng - d},${perto.lat + d},${perto.lng + d},${perto.lat - d}` : '';
    let r;
    try { r = await comPrazo(fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=br&accept-language=pt-BR${viewbox}&q=${encodeURIComponent(q)}`), 9000); }
    catch { throw new Error('O mapa não respondeu. Tente de novo ou digite km e minutos.'); }
    if (!r.ok) throw new Error('O mapa não respondeu. Tente de novo ou digite km e minutos.');
    return (await r.json()).map((x) => ({ nome: x.display_name.replace(/, (Região [^,]+|Brasil|\d{5}-\d{3})(?=,|$)/g, ''), lat: +x.lat, lng: +x.lon }));
  }
  // Caminho pelo OpenStreetMap, sem trânsito. null se nenhum servidor responder.
  async function rotaLivre(de, para, prazo) {
    for (const base of ['https://router.project-osrm.org', 'https://routing.openstreetmap.de/routed-car']) {
      try {
        const r = await comPrazo(fetch(`${base}/route/v1/driving/${de.lng},${de.lat};${para.lng},${para.lat}?overview=full&geometries=geojson`), prazo);
        const x = r.ok && (await r.json()).routes?.[0];
        if (x) return { km: x.distance / 1000, minutos: x.duration / 60, livre: x.duration / 60, previsto: false, linha: x.geometry?.coordinates || null };
      } catch { /* tenta o próximo */ }
    }
    return null;
  }
  // A conta grátis da TomTom recusa muitos pedidos no mesmo segundo: tenta mais uma vez.
  const naTomTom = async (de, para, saida) => {
    for (let vez = 0; vez < 2 && rotaAtiva; vez++) {
      if (vez) await new Promise((r) => setTimeout(r, 1200));
      const t = await funcaoRota({ tipo: 'rota', de, para, saida });
      if (t?.km) return { km: t.km, minutos: t.minutos, livre: t.livre, previsto: true, linha: t.linha || null };
    }
    return null;
  };
  // Tempo, com o trânsito da TomTom, de um caminho já conhecido: mede em 3 pedaços para ela não desviar dele.
  // Sem resposta, usa o tempo do caminho longo (tt): o importante é não perder o caminho curto.
  async function medeCaminho(osm, tt, de, para, saida) {
    const l = osm.linha, meio = [1 / 3, 2 / 3].map((k) => l[Math.floor(k * (l.length - 1))]).map(([lng, lat]) => ({ lat, lng }));
    const ps = [de, ...meio, para], ts = [];
    for (let i = 1; i < ps.length; i++) {
      const t = await naTomTom(ps[i - 1], ps[i], new Date(new Date(saida).getTime() + ts.reduce((n, x) => n + x.minutos, 0) * 60000).toISOString());
      if (!t) return { ...osm, minutos: Math.max(osm.minutos, tt.minutos), previsto: true };
      ts.push(t);
    }
    const s = (k) => ts.reduce((n, t) => n + (t[k] ?? t.minutos), 0), r = osm.km / s('km');
    return { ...osm, minutos: s('minutos') * r, livre: s('livre') * r, previsto: true };
  }
  // linha = caminho da rota [[lng, lat], ...], usado no mapa e para achar os pedágios.
  // previsto = minutos já com o trânsito da hora de saída (TomTom). Senão, é o tempo sem trânsito.
  // opcoes = os caminhos encontrados; o primeiro é o escolhido. A TomTom às vezes dobra os km para ganhar
  // 1 minuto: quando o OpenStreetMap acha um caminho mais curto, comparamos o tempo dos dois.
  async function buscarRota(de, para, saida) {
    const [tt, osm] = await Promise.all([naTomTom(de, para, saida), rotaLivre(de, para, rotaAtiva ? 6000 : 15000)]);
    if (!tt && !osm) throw new Error('Não consegui calcular a rota. Digite km e minutos.');
    let opcoes = [tt || osm];
    if (tt && osm?.linha?.length > 3 && tt.km - osm.km > Math.max(0.5, tt.km * 0.03)) {
      opcoes = escolheRota([tt, await medeCaminho(osm, tt, de, para, saida)]);
    }
    return { ...opcoes[0], opcoes };
  }

  // l = { campo, achado (select), rotulo, ponto }: procura o endereço digitado e mostra as opções para conferir.
  async function acharLugar(l, aoEscolher) {
    const texto = l.campo.value.trim(), rot = l.rotulo.toLowerCase();
    if (!texto) throw new Error(/^Parada|final$/.test(l.rotulo) ? `Preencha ou remova: ${rot}.` : `Informe ${rot === 'origem' ? 'a origem' : 'o destino'}.`);
    if (l.ponto?.texto !== texto) {
      const lugares = await buscarLugares(texto, PERTO);
      if (l.campo.value.trim() !== texto) throw new Error('O endereço mudou. Busque de novo.');
      if (!lugares.length) throw new Error(`Não achei "${texto}" (${rot}). Escreva também a cidade, ou digite km e minutos.`);
      l.ponto = { texto, lugares, i: 0 };
    }
    l.achado.replaceChildren(...l.ponto.lugares.map((p, i) => new Option(p.nome, i, false, i === l.ponto.i)));
    l.achado.setAttribute('aria-label', 'Endereço encontrado: ' + rot);
    l.achado.onchange = () => { l.ponto.i = +l.achado.value; aoEscolher(); };
    l.achado.hidden = false;
    return l.ponto.lugares[l.ponto.i];
  }
  // Rota passando por todos os pontos, na ordem. Cada trecho sai na hora em que o anterior termina.
  async function buscarTrechos(pontos, saida, vale = () => true) {
    const trechos = [], soma = (k) => trechos.reduce((s, t) => s + (t[k] ?? t.minutos), 0);
    for (let i = 1; i < pontos.length; i++) {
      trechos.push(await buscarRota(pontos[i - 1], pontos[i], new Date(saida.getTime() + soma('minutos') * 60000).toISOString()));
      if (!vale()) return null;
    }
    return { trechos, ida: { km: soma('km'), minutos: soma('minutos'), livre: soma('livre'), previsto: trechos.every((t) => t.previsto) } };
  }
  return { buscarLugares, buscarRota, acharLugar, buscarTrechos };
}
