// Abre a página de ganhos da Uber numa aba de fundo, com o login que já existe no Chrome, e lê as corridas novas.
// Devagar de propósito (3 a 5 s entre consultas, no máximo 40) e para na primeira recusa. Não contorna login nem verificação.
const PAGINA = 'https://drivers.uber.com/earnings/activities';
let atual = null;  // uma coleta por vez

chrome.runtime.onMessage.addListener((m, quem) => {
  if (quem.id !== chrome.runtime.id) return;
  // O dryver precisa continuar vivo para atender o iPhone: a economia de memória do Chrome não pode descartar a aba.
  if (m?.manter && quem.tab) chrome.tabs.update(quem.tab.id, { autoDiscardable: false }).catch(() => {});
  if (m?.andamento) atual?.postMessage({ tipo: 'andamento', texto: m.andamento });
});

chrome.runtime.onConnect.addListener((porta) => {
  const envia = (m) => { try { porta.postMessage(m); } catch { /* o site foi fechado */ } };
  porta.onDisconnect.addListener(() => { if (atual === porta) atual = null; });
  porta.onMessage.addListener(async (pedido) => {
    if (atual) return envia({ tipo: 'erro', erro: 'ocupada' });
    atual = porta;
    let aba = null, manter = false;
    try {
      aba = await chrome.tabs.create({ url: PAGINA, active: false });
      const url = await espera(aba.id);
      // Fora da página de ganhos = login ou verificação: mostra a aba para a pessoa resolver.
      if (!url.startsWith('https://drivers.uber.com/earnings')) { manter = true; throw new Error('login'); }
      const [r] = await chrome.scripting.executeScript({ target: { tabId: aba.id }, func: leUber, args: [pedido] });
      if (!r?.result) throw new Error('vazia');
      if (r.result.erro) { manter = r.result.erro === 'login'; throw new Error(r.result.erro); }
      envia({ tipo: 'pronto', dados: r.result });
    } catch (e) {
      envia({ tipo: 'erro', erro: String(e?.message || e) });
    } finally {
      if (atual === porta) atual = null;
      if (aba) await (manter ? chrome.tabs.update(aba.id, { active: true }) : chrome.tabs.remove(aba.id)).catch(() => {});
    }
  });
});

// Espera a aba carregar e parar de redirecionar. Sem permissão para o endereço (ex.: auth.uber.com), a url vem vazia.
async function espera(id) {
  let igual = 0, antes = null;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const t = await chrome.tabs.get(id);
    igual = t.status === 'complete' && (t.url || '') === antes ? igual + 1 : 0;
    antes = t.url || '';
    if (igual >= 3) return antes;
  }
  throw new Error('demorou');
}

// Roda dentro da página da Uber. Precisa ser independente: não enxerga nada deste arquivo.
async function leUber({ semanas, conhecidas }) {
  const MAX = 40, ja = new Set(conhecidas);
  let chamadas = 0;
  const pausa = () => new Promise((r) => setTimeout(r, 3000 + Math.random() * 2000));
  const diz = (andamento) => { try { chrome.runtime.sendMessage({ andamento }).catch(() => {}); } catch { /* sem ouvinte */ } };
  const pede = async (qual, corpo) => {
    if (chamadas++) await pausa();
    const r = await fetch('/earnings/api/' + qual, { method: 'POST', headers: { 'content-type': 'application/json', 'x-csrf-token': 'x' }, body: JSON.stringify(corpo) });
    if (r.status === 401) throw new Error('login');
    if (r.status === 403 || r.status === 429) throw new Error('bloqueio');
    if (!r.ok) throw new Error('uber ' + r.status);
    if (!/json/.test(r.headers.get('content-type') || '')) throw new Error('login');
    return (await r.json()).data;
  };
  const itens = (l) => (l || []).map((i) => ({ label: i.label, formattedValue: i.formattedValue, ...(i.items?.length ? { items: itens(i.items) } : {}) }));
  const feed = [], viagens = {};
  try {
    for (const [de, ate] of semanas) {
      diz('Lendo a lista de corridas…');
      let cursor = null;
      for (let p = 0; p < 8 && chamadas < MAX; p++) {
        const d = await pede('getWebActivityFeed', { startDateIso: de, endDateIso: ate, paginationOption: cursor ? { cursor } : {} });
        const l = d?.activities || [];
        for (const f of l) {
          if (feed.some((x) => x.uuid === f.uuid)) continue;
          const m = f.tripMetaData || {};
          feed.push({ uuid: f.uuid, em: f.recognizedAt, titulo: f.activityTitle, total: f.formattedTotal, type: f.type, status: f.status,
            km: m.formattedDistance || '', dur: m.formattedDuration || '', o: m.pickupAddress || '', d: m.dropOffAddress || '' });
        }
        cursor = l.length ? d.pagination?.nextCursor : null;
        if (!cursor) break;
      }
    }
    const novas = feed.filter((f) => f.type === 'TRIP' && /[1-9]/.test(f.total || '') && !ja.has(f.uuid.slice(0, 8)));
    novas.sort((a, b) => a.em - b.em);  // se não der tempo de todas, ficam faltando as mais recentes
    let n = 0;
    for (const f of novas) {
      if (chamadas >= MAX) break;
      diz(`Lendo corrida ${++n} de ${novas.length}…`);
      const d = await pede('getTrip', { tripUUID: f.uuid });
      viagens[f.uuid] = { requestedAt: d.metadata.requestedAt, cards: d.cards.filter((c) => /Breakdown/.test(c.type)).map((c) => ({ type: c.type,
        itens: c.components.filter((x) => x.type === 'breakdownListV2').flatMap((x) => itens(x.breakdownListV2.items)) })) };
    }
    return { feed, viagens, faltaram: novas.length - Object.keys(viagens).length };
  } catch (e) {
    // O que já foi lido não se perde.
    if (Object.keys(viagens).length) return { feed, viagens, faltaram: 1, parou: String(e.message || e) };
    return { erro: String(e.message || e) };
  }
}
