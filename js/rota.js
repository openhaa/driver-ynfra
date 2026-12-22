// Endereços e rotas (km, minutos e caminho). Usado no site e no painel.
export function comPrazo(p, ms = 15000, msg = 'O servidor demorou para responder. Verifique a internet e tente de novo.') {
  let t; const prazo = new Promise((_, e) => { t = setTimeout(() => e(new Error(msg)), ms); });
  return Promise.race([p, prazo]).finally(() => clearTimeout(t));
}

// Itu: lugares da região aparecem primeiro na busca.
const PERTO = { lat: -23.264, lng: -47.299 };

// sb: cliente do Supabase (para a função "rota") ou null.
export function criaRota(sb) {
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
    const t = await funcaoRota({ tipo: 'lugares', q, perto });
    if (t?.lugares?.length) return t.lugares;
    const d = 0.8, viewbox = perto ? `&viewbox=${perto.lng - d},${perto.lat + d},${perto.lng + d},${perto.lat - d}` : '';
    let r;
    try { r = await comPrazo(fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=br&accept-language=pt-BR${viewbox}&q=${encodeURIComponent(q)}`), 9000); }
    catch { throw new Error('O mapa não respondeu. Tente de novo ou digite km e minutos.'); }
    if (!r.ok) throw new Error('O mapa não respondeu. Tente de novo ou digite km e minutos.');
    return (await r.json()).map((x) => ({ nome: x.display_name.replace(/, (Região [^,]+|Brasil|\d{5}-\d{3})(?=,|$)/g, ''), lat: +x.lat, lng: +x.lon }));
  }
  // linha = caminho da rota [[lng, lat], ...], usado para achar os pedágios.
  // { km, minutos, previsto }: previsto = minutos já com o trânsito da hora de saída (TomTom). Senão, é o tempo sem trânsito.
  async function buscarRota(de, para, saida) {
    const t = await funcaoRota({ tipo: 'rota', de, para, saida });
    if (t?.km) return { km: t.km, minutos: t.minutos, livre: t.livre, previsto: true, linha: t.linha || null };
    for (const base of ['https://router.project-osrm.org', 'https://routing.openstreetmap.de/routed-car']) {
      try {
        const r = await comPrazo(fetch(`${base}/route/v1/driving/${de.lng},${de.lat};${para.lng},${para.lat}?overview=full&geometries=geojson`), 15000);
        const x = r.ok && (await r.json()).routes?.[0];
        if (x) return { km: x.distance / 1000, minutos: x.duration / 60, livre: x.duration / 60, previsto: false, linha: x.geometry?.coordinates || null };
      } catch { /* tenta o próximo */ }
    }
    throw new Error('Não consegui calcular a rota. Digite km e minutos.');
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
