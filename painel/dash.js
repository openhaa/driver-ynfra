// Motor do painel em dryver.ynfra.pro/painel.
// Faz o papel do "dash" do painel antigo (claude.ai): datasets, cálculos, desenhos e filtros,
// lendo do Supabase (tabela painel_dados + tabelas do site) e gravando lá.
(function () {
  'use strict';
  const cfg = window.CONFIG_SITE || {};
  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, lock: async (_n, _t, fn) => fn() },
  });
  window.painelSb = sb;

  // ---------- dados brutos ----------
  const ARQUIVOS = ['corridas_arquivo', 'abastecimentos', 'diario_carro', 'drivvo_despesas', 'locais', 'pedagios', 'postos', 'tempo_online'];
  const DOCS = { gastos: 'gastos', meta: 'meta', semaforo: 'semaforo' };
  const COLECOES = { frota_veiculos: 'frota/veiculos', frota_motoristas: 'frota/motoristas', frota_checklists: 'frota/checklists' };
  const SITE = ['veiculos', 'abastecimentos', 'despesas', 'corridas'];
  let bruto = { painel: [], veiculos: [], abastecimentos: [], despesas: [], corridas: [] };
  let estado = 'loading', erro = '', carregadoEm = 0;

  const T = window.dryverTags;
  async function tudo(tabela) {
    const out = [];
    for (let de = 0; ; de += 1000) {
      const { data, error } = await sb.from(tabela).select('*').order(tabela === 'painel_dados' ? 'colecao' : 'id').order('id').range(de, de + 999);
      if (error) throw new Error(tabela + ': ' + error.message);
      out.push(...data);
      if (data.length < 1000) return out;
    }
  }
  async function carregar() {
    try {
      const [painel, jornadas, ...site] = await Promise.all([tudo('painel_dados'), tudo('jornadas').catch(() => []), ...SITE.map(tudo)]);
      bruto = { painel, jornadas };
      SITE.forEach((t, i) => { bruto[t] = site[i]; });
      estado = 'ok'; erro = ''; carregadoEm = Date.now();
    } catch (e) {
      console.error(e);
      if (estado !== 'ok') { estado = 'error'; erro = String(e.message || e); }
    }
    mudou();
  }

  // ---------- conversões entre o site e o painel ----------
  const nomesPainel = () => fontes.frota_veiculos().map((v) => v.nome).filter(Boolean);
  function nomeCarro(veiculoId) {
    const v = bruto.veiculos.find((x) => x.id === veiculoId);
    if (!v) return 'Versa';
    const ns = nomesPainel().filter((n) => v.nome === n || v.nome.startsWith(n + ' ')).sort((a, b) => b.length - a.length);
    return ns[0] || v.nome;
  }
  function idCarro(nome) {
    const vs = bruto.veiculos;
    const v = vs.find((x) => x.nome === nome) || vs.find((x) => nome && x.nome.startsWith(nome + ' ')) || vs.find((x) => x.ativo) || vs[0];
    return v ? v.id : null;
  }
  const quem = (email) => (/lenita/i.test(email || '') ? 'Lenita' : 'André');
  const COMB_PAINEL = { 'gasolina comum': 'Gasolina Comum', 'gasolina aditivada': 'Gasolina Aditivada' };
  const COMB_SITE = { 'gasolina comum': 'Gasolina comum', 'gasolina aditivada': 'Gasolina aditivada' };
  const comb = (c, mapa) => mapa[(c || '').toLowerCase()] || c;
  const hm = (t) => (t ? String(t).slice(0, 5) : null);
  const minDe = (t) => { const [h, m] = String(t || '').split(':').map(Number); return h * 60 + m; };
  const somaMin = (t, min) => { const x = (minDe(t) + Math.round(min)) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const ehUuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
  const SERVICOS = ['Troca de óleo', 'Manutenção', 'Pneus', 'Freios', 'Revisão'];

  function arquivo(ds) {
    const blocos = bruto.painel.filter((r) => r.colecao === 'arquivo' && r.id.split('#')[0] === ds)
      .sort((a, b) => (+a.id.split('#')[1] || 0) - (+b.id.split('#')[1] || 0));
    // '#ext' = corridas que o site coletou no computador; se o Claude já trouxe a mesma, vale a dele (igual a js/calculo.js).
    const linhas = (r) => (r.dados && r.dados.rows) || [], ext = blocos.find((r) => r.id.endsWith('#ext'));
    const l = blocos.filter((r) => r !== ext).flatMap(linhas);
    if (!ext) return l;
    const ja = new Set(l.map((x) => x.id));
    return l.concat(linhas(ext).filter((x) => !ja.has(x.id)));
  }
  const fontes = {};
  ARQUIVOS.forEach((ds) => { fontes[ds] = () => arquivo(ds); });
  Object.entries(DOCS).forEach(([ds, id]) => {
    fontes[ds] = () => bruto.painel.filter((r) => r.colecao === 'doc' && r.id === id).map((r) => ({ id: r.id, ...r.dados }));
  });
  Object.entries(COLECOES).forEach(([ds, col]) => {
    fontes[ds] = () => bruto.painel.filter((r) => r.colecao === col).map((r) => ({ id: r.id, ...r.dados }));
  });
  // Tags: as linhas do histórico do Drivvo usam as da linha igual no site; sem o banco/011, valem as do tipo.
  const tagsDespesa = (d, tipo) => (d && Array.isArray(d.tags) ? d.tags : T.padrao(tipo));
  const chaveDespesa = (d) => d.data + '|' + (+d.valor).toFixed(2);
  fontes.drivvo_despesas = () => {
    const site = new Map(bruto.despesas.map((d) => [chaveDespesa(d), d]));
    return arquivo('drivvo_despesas').map((d) => ({ ...d, tags: tagsDespesa(site.get(chaveDespesa(d)), d.categoria) }));
  };
  fontes.abastecimentos = () => {
    const site = new Map(bruto.abastecimentos.filter((a) => a.odometro).map((a) => [a.odometro, a]));
    return arquivo('abastecimentos').map((a) => ({ ...a, tags: site.get(a.odometro)?.tags || [] }));
  };
  // Tags das corridas coletadas: guardadas à parte, pelo id, porque a coleta regrava os blocos de corridas.
  fontes.tags_corrida = () => bruto.painel.filter((r) => r.colecao === 'tags_corrida').map((r) => ({ id: r.id, tags: r.dados.tags || [] }));
  // Abastecimentos e despesas lançados no site (o histórico do Drivvo continua vindo do arquivo).
  fontes.frota_abastecimentos = () => {
    const odos = new Set(arquivo('abastecimentos').map((a) => a.odometro).filter(Boolean));
    return bruto.abastecimentos.filter((a) => a.fonte !== 'drivvo' && !(a.odometro && odos.has(a.odometro))).map((a) => ({
      id: a.id, data: a.data, veiculo: nomeCarro(a.veiculo_id), motorista: quem(a.criado_por), combustivel: comb(a.combustivel, COMB_PAINEL),
      valor: +a.valor || 0, litros: a.combustivel === 'Elétrico' ? 0 : (+a.litros || 0), odometro: a.odometro || null, cheio: a.tanque_cheio === false ? 'nao' : 'sim',
      posto: a.posto || null, pagamento: a.pagamento || null, obs: a.combustivel === 'Elétrico' ? ['Recarga ' + (+a.litros || 0) + ' kWh', a.obs].filter(Boolean).join(' · ') : (a.obs || null), tags: a.tags || [],
    }));
  };
  // Jornadas marcadas no site (Iniciar/Encerrar), só as encerradas. Horários no fuso do aparelho.
  const local = (iso) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' '); };
  fontes.jornadas = () => (bruto.jornadas || []).filter((j) => j.inicio && j.fim).map((j) => {
    const t = (x) => new Date(x).getTime(), fim = t(j.fim);
    const pausa = (j.pausas || []).reduce((s, p) => s + Math.max(0, Math.min(p.fim ? t(p.fim) : fim, fim) - t(p.ini)), 0);
    const ini = local(j.inicio);
    return { id: j.id, data: ini.slice(0, 10), ini, fim: local(j.fim), horas: Math.max(0, fim - t(j.inicio) - pausa) / 36e5,
      km: j.km_inicio != null && j.km_fim != null && j.km_fim >= j.km_inicio ? j.km_fim - j.km_inicio : null,
      odo_inicio: j.km_inicio ?? null, odo_fim: j.km_fim ?? null,
      carro: nomeCarro(j.veiculo_id), motorista: quem(j.criado_por), tags: T.daJornada(j.tags, ini) };
  });
  fontes.frota_despesas = () => {
    const ja = new Set(arquivo('drivvo_despesas').map((d) => d.data + '|' + (+d.valor).toFixed(2)));
    return bruto.despesas.filter((d) => d.fonte !== 'drivvo' && !ja.has(d.data + '|' + (+d.valor).toFixed(2))).map((d) => ({
      id: d.id, data: d.data, veiculo: nomeCarro(d.veiculo_id), tipo: SERVICOS.includes(d.tipo) ? 'servico' : 'despesa',
      categoria: d.tipo, descricao: d.descricao || null, valor: +d.valor || 0, odometro: d.odometro || null, tags: tagsDespesa(d, d.tipo),
    }));
  };
  // Pedágio pago numa corrida entra junto com os da NuTag. Se a fatura já trouxe esse valor
  // no mesmo dia e carro, a corrida não soma de novo.
  fontes.pedagios = () => {
    const tag = arquivo('pedagios'), noDia = {};
    tag.forEach((p) => { const k = p.data + '|' + p.veiculo; noDia[k] = (noDia[k] || 0) + (+p.valor || 0); });
    const extra = [];
    bruto.corridas.filter((c) => +c.pedagio > 0).forEach((c) => {
      const carro = nomeCarro(c.veiculo_id), k = c.data + '|' + carro, v = +c.pedagio;
      if ((noDia[k] || 0) >= v - 0.01) { noDia[k] -= v; return; }
      extra.push({ id: 'cr_' + c.id, data: c.data, veiculo: carro, tipo: 'despesa', categoria: 'Pedágio', descricao: 'Pedágio de corrida ' + c.app, valor: v, fonte: 'corrida' });
    });
    return tag.concat(extra);
  };
  fontes.corridas_manuais = () => bruto.corridas.map((c) => {
    const ini = hm(c.inicio);
    return {
      id: c.id, data: c.data, inicio: ini, fim: hm(c.fim) || (ini && c.minutos != null ? somaMin(ini, c.minutos) : ini),
      minutos: c.minutos ?? null, km_inicio: c.km_inicio != null ? +c.km_inicio : null, km_fim: c.km_fim != null ? +c.km_fim : null, pedagio: +c.pedagio || 0, origem: c.origem || null, destino: c.destino || null, paradas: Array.isArray(c.paradas) ? c.paradas : [],
      km: c.km != null ? +c.km : null, valor: +c.valor || 0, gorjeta: +c.gorjeta || 0, pago_usuario: c.pago_usuario != null ? +c.pago_usuario : null,
      pagamento: c.pagamento || null, app: c.app === 'Lalamove' ? 'LalaMove' : c.app, tipo: c.tipo || null, cliente: c.cliente || null,
      carro: nomeCarro(c.veiculo_id), motorista: c.motorista || quem(c.criado_por), obs: c.obs || null, tags: c.tags || [],
    };
  });

  // ---------- gravação (o painel chama claude.use('db')) ----------
  const linha = (o) => { const r = {}; Object.keys(o).forEach((k) => { if (o[k] !== undefined && o[k] !== '') r[k] = o[k]; }); return r; };
  const nOuNull = (v) => (v === '' || v == null || !isFinite(+v) ? null : +v);
  const PARA_SITE = {
    'frota/abastecimentos': ['abastecimentos', (r) => {
      const litros = nOuNull(r.litros), valor = nOuNull(r.valor) || 0;
      return { veiculo_id: idCarro(r.veiculo), data: r.data, odometro: r.odometro ? Math.round(+r.odometro) : null, combustivel: comb(r.combustivel, COMB_SITE) || 'Etanol',
        litros, valor, preco_litro: litros ? +(valor / litros).toFixed(3) : null, tanque_cheio: r.cheio !== 'nao', posto: r.posto || null,
        pagamento: r.pagamento || null, obs: r.obs || null };
    }],
    'frota/despesas': ['despesas', (r) => ({ veiculo_id: idCarro(r.veiculo), data: r.data, tipo: r.categoria || (r.tipo === 'servico' ? 'Manutenção' : 'Outro'),
      descricao: r.descricao || null, valor: nOuNull(r.valor) || 0, odometro: r.odometro ? Math.round(+r.odometro) : null })],
    'lancamentos/corridas': ['corridas', (r) => {
      let min = null; if (r.inicio && r.fim) { min = minDe(r.fim) - minDe(r.inicio); if (min < 0) min += 1440; }
      // Colunas do banco/008: só vão quando o banco já as tem ou quando foram preenchidas.
      const novas = { km_inicio: nOuNull(r.km_inicio), km_fim: nOuNull(r.km_fim), pedagio: nOuNull(r.pedagio) || 0 };
      const manda = bruto.corridas.some((c) => 'pedagio' in c) || Object.values(novas).some(Boolean);
      const lugares = { origem: r.origem || null, destino: r.destino || null };  // banco/009
      const mandaP = bruto.corridas.some((c) => 'paradas' in c) || (r.paradas || []).length > 0;  // banco/010
      const mandaL = bruto.corridas.some((c) => 'origem' in c) || r.origem || r.destino;
      return { ...(manda ? novas : {}), ...(mandaL ? lugares : {}), ...(mandaP ? { paradas: r.paradas || [] } : {}), veiculo_id: idCarro(r.carro), app: r.app === 'LalaMove' ? 'Lalamove' : (r.app || 'Particular'), tipo: r.tipo || null, data: r.data,
        inicio: r.inicio, fim: r.fim || null, minutos: min, km: nOuNull(r.km), valor: nOuNull(r.valor) || 0, pago_usuario: nOuNull(r.pago_usuario),
        gorjeta: nOuNull(r.gorjeta) || 0, pagamento: r.pagamento || null, cliente: r.cliente || null, motorista: r.motorista || null, obs: r.obs || null };
    }],
  };
  // Lugares salvos com nome (os mesmos do site), usados na corrida particular.
  window.painelLugares = () => ((bruto && bruto.painel) || []).filter((r) => r.colecao === 'lugar').map((r) => ({ id: r.id, ...r.dados }));
  window.painelSalvaLugar = async (novo, antigo) => {
    const id = antigo?.id || crypto.randomUUID(), { id: _, ...dados } = { ...antigo, ...novo };
    await gravar('lugar/' + id, dados);
    return { id, ...dados };
  };
  async function gravar(caminho, row) {
    const p = caminho.replace(/^data\/users\/[^/]+\//, '').split('/');
    const id = p.pop(), col = p.join('/');
    const site = PARA_SITE[col];
    if (site) {
      const [tab, conv] = site;
      if (row == null) {
        if (ehUuid(id)) { const { error } = await sb.from(tab).delete().eq('id', id); if (error) throw error; }
      } else if (ehUuid(id)) {
        const { error } = await sb.from(tab).update({ ...conv(row), atualizado_em: new Date().toISOString() }).eq('id', id); if (error) throw error;
      } else {
        const nova = conv(row);
        if (bruto[tab].some((x) => 'tags' in x)) nova.tags = tab === 'despesas' ? T.padrao(nova.tipo) : tab === 'corridas' ? T.daCorrida([], nova) : [];
        const { error } = await sb.from(tab).insert(nova); if (error) throw error;
      }
      bruto[tab] = await tudo(tab);
    } else {
      const colecao = col || 'doc';
      if (row == null) {
        const { error } = await sb.from('painel_dados').delete().eq('colecao', colecao).eq('id', id); if (error) throw error;
      } else {
        const dados = linha(row); delete dados.id;
        const { error } = await sb.from('painel_dados').upsert({ colecao, id, data: dados.data || null, dados, atualizado_em: new Date().toISOString() });
        if (error) throw error;
      }
      bruto.painel = await tudo('painel_dados');
    }
    mudou();
  }
  // Grava as tags. itens: [{ id, tags, data, inicio, app }]; tabela: 'corridas' (id do painel), 'despesas', 'abastecimentos' ou 'jornadas'.
  window.painelSalvaTags = async (tabela, itens) => {
    const agora = new Date().toISOString(), certo = ({ error }) => { if (error) throw error; };
    const doArquivo = tabela === 'corridas' ? itens.filter((x) => !x.id.startsWith('m_')) : [];
    for (const x of itens.filter((i) => !doArquivo.includes(i))) {
      certo(await sb.from(tabela).update({ tags: x.tags, atualizado_em: agora }).eq('id', x.id.replace(/^m_/, '')));
    }
    if (doArquivo.length) {
      certo(await sb.from('painel_dados').upsert(doArquivo.map(({ id, tags, data, inicio, app }) => (
        { colecao: 'tags_corrida', id, data, dados: { tags, data, inicio, app }, atualizado_em: agora })), { onConflict: 'colecao,id' }));
      bruto.painel = await tudo('painel_dados');
    }
    if (doArquivo.length < itens.length) bruto[tabela] = await tudo(tabela);
    mudou();
  };
  const db = { doc: (caminho) => ({ set: (row) => gravar(caminho, row), update: (row) => gravar(caminho, row), delete: () => gravar(caminho, null) }) };
  window.claude = Object.freeze({ use: async (nome) => (nome === 'db' ? db : nome === 'user' ? { id: async () => 'me' } : null) });

  // ---------- filtros ----------
  let params = {};
  try { new URLSearchParams(location.search).forEach((v, k) => { if (v) params[k] = v; }); } catch (e) { /* nada */ }
  function escreveUrl() {
    const q = new URLSearchParams(params).toString();
    try { history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* nada */ }
  }

  // ---------- cálculos ----------
  const calcs = new Map();
  let cache = new Map();
  function data(id) {
    if (cache.has(id)) return cache.get(id);
    let r;
    if (calcs.has(id)) {
      cache.set(id, { status: 'loading', data: null });
      const def = calcs.get(id);
      const ins = (def.inputs || []).map(data);
      const ruim = ins.find((x) => x.status !== 'ok');
      if (ruim) r = { status: ruim.status, data: null, message: ruim.message };
      else {
        try { r = { status: 'ok', data: def.fn(...ins.map((x) => x.data)) }; }
        catch (e) { console.error('cálculo', id, e); r = { status: 'error', data: null, message: String(e && e.message || e) }; }
      }
    } else if (fontes[id]) {
      if (estado === 'loading') r = { status: 'loading', data: [] };
      else if (estado === 'error') r = { status: 'error', data: [], message: erro };
      else { try { r = { status: 'ok', data: fontes[id]() }; } catch (e) { console.error('fonte', id, e); r = { status: 'error', data: [], message: String(e) }; } }
    } else r = { status: 'missing', data: [] };
    cache.set(id, r);
    return r;
  }

  // ---------- desenhos ----------
  const draws = new Map(), onDatas = [];
  let versao = 0, agendado = false;
  const visivel = (el) => el.isConnected && !el.closest('[hidden]') && !(el.parentElement && el.parentElement.closest('[data-draw]'));
  function desenha(so) {
    agendado = false;
    if (!so) onDatas.forEach((fn) => { try { fn(); } catch (e) { console.error('onData', e); } });
    draws.forEach((fn, nome) => {
      if (so && so !== true && so !== nome) return;
      document.querySelectorAll('[data-draw="' + CSS.escape(nome) + '"]').forEach((el) => {
        if (!visivel(el)) return;
        if (so === true && el.__v === versao) return;
        el.__v = versao;
        try { fn(el); } catch (e) { console.error('desenho', nome, e); }
      });
    });
  }
  function mudou() { cache = new Map(); versao++; if (!agendado) { agendado = true; requestAnimationFrame(() => desenha()); } }

  window.dash = {
    data,
    calc: (id, def) => { calcs.set(id, def); cache = new Map(); },
    draw: (nome, fn) => { if (typeof fn === 'function') draws.set(nome, fn); if (pronto) { if (fn) mudou(); else desenha(nome); } },
    onData: (fn) => { onDatas.push(fn); if (pronto) { try { fn(); } catch (e) { console.error(e); } } },
    params: () => ({ ...params }),
    setParams: (o) => { Object.entries(o || {}).forEach(([k, v]) => { if (v == null || v === '') delete params[k]; else params[k] = String(v); }); escreveUrl(); mudou(); },
    resetParams: () => { params = {}; escreveUrl(); mudou(); },
    refresh: () => carregar(),
    colors: ['#8b3dff', '#00e5ff', '#c77dff', '#34d399', '#fbbf24', '#f87171'],
    setLink: () => {},
    recarregar: () => carregar(),
    atualizadoEm: () => carregadoEm,
  };

  let pronto = false;
  async function iniciar() {
    const { data: s } = await sb.auth.getSession();
    if (!s.session) { location.replace('../?volta=painel'); return; }
    pronto = true;
    mudou();
    // Seção que aparece (troca de guia) desenha o que ainda não foi desenhado.
    new MutationObserver(() => { if (!agendado) requestAnimationFrame(() => desenha(true)); })
      .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(mudou, 150); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - carregadoEm > 60000) carregar(); });
    await carregar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else setTimeout(iniciar);
})();
