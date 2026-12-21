// Camada de dados: Supabase (padrão) ou "modo local" quando config.js está vazio.
const cfg = window.CONFIG_SITE || {};
export const modoLocal = !cfg.supabaseUrl || !cfg.supabaseAnonKey;

let sb = null;
if (!modoLocal) {
  sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    // lock simples: o padrão às vezes trava no iPhone quando o app volta do segundo plano.
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, lock: async (_n, _t, fn) => fn() },
  });
}

export const TABELAS = ['veiculos', 'abastecimentos', 'despesas', 'corridas', 'postos', 'jornadas'];
const novoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

const CHAVE = 'driver-ynfra-v1';
function lerLocal() {
  try { const d = JSON.parse(localStorage.getItem(CHAVE) || '{}'); for (const t of TABELAS) d[t] ||= []; return d; }
  catch { return Object.fromEntries(TABELAS.map((t) => [t, []])); }
}
function gravarLocal(d) { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch { /* sem espaço */ } }

export function comPrazo(p, ms = 15000, msg = 'O servidor demorou para responder. Verifique a internet e tente de novo.') {
  let t; const prazo = new Promise((_, e) => { t = setTimeout(() => e(new Error(msg)), ms); });
  return Promise.race([p, prazo]).finally(() => clearTimeout(t));
}
function traduz(e) {
  const m = String(e?.message || e);
  if (/Invalid login/i.test(m)) return new Error('E-mail ou senha incorretos.');
  if (/Email not confirmed/i.test(m)) return new Error('E-mail ainda não confirmado.');
  if (/rate limit/i.test(m)) return new Error('Muitas tentativas. Aguarde alguns minutos.');
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return new Error('Sem conexão com a internet.');
  if (/row-level security|permission denied/i.test(m)) return new Error('Seu usuário não tem permissão (não está na lista de membros).');
  return new Error(m);
}

export async function usuarioAtual() {
  if (modoLocal) return { email: 'modo local' };
  const { data } = await comPrazo(sb.auth.getSession());
  return data.session?.user || null;
}
export async function entrar(email, senha) {
  const { error } = await comPrazo(sb.auth.signInWithPassword({ email, password: senha }));
  if (error) throw traduz(error);
}
export async function sair() { if (sb) await sb.auth.signOut(); }
export async function recuperarSenha(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw traduz(error);
}
export async function trocarSenha(nova) {
  const { error } = await sb.auth.updateUser({ password: nova });
  if (error) throw traduz(error);
}
export function aoMudarSessao(fn) { if (sb) sb.auth.onAuthStateChange((ev, s) => fn(ev, s)); }

const hhmm = (t) => (t ? String(t).slice(0, 5) : null);
export async function carregarTudo() {
  if (modoLocal) return { ...lerLocal(), postosAtivo: true, jornadasAtivo: true };
  const rs = await comPrazo(Promise.all([
    sb.from('veiculos').select('*').order('nome'),
    sb.from('abastecimentos').select('*').order('data').order('odometro'),
    sb.from('despesas').select('*').order('data'),
    sb.from('corridas').select('*').order('data').order('inicio'),
  ]));
  for (const r of rs) if (r.error) throw traduz(r.error);
  const [v, a, d, c] = rs.map((r) => r.data);
  // Cadastro de postos (banco/004). Enquanto o SQL não roda, o site funciona sem ele.
  const [p, j] = await Promise.all([
    comPrazo(sb.from('postos').select('*').order('nome')).catch((e) => ({ error: e })),
    comPrazo(sb.from('jornadas').select('*').order('inicio')).catch((e) => ({ error: e })),  // banco/005
  ]);
  return {
    jornadas: j.error ? [] : j.data, jornadasAtivo: !j.error,
    postos: p.error ? [] : p.data, postosAtivo: !p.error,
    veiculos: v,
    abastecimentos: a.map((x) => ({ ...x, hora: hhmm(x.hora) })),
    despesas: d,
    corridas: c.map((x) => ({ ...x, inicio: hhmm(x.inicio), fim: hhmm(x.fim) })),
  };
}

export async function salvar(tabela, registro) {
  const agora = new Date().toISOString();
  if (modoLocal) {
    const d = lerLocal(); const lista = d[tabela];
    if (registro.id) {
      const i = lista.findIndex((x) => x.id === registro.id);
      const novo = { ...lista[i], ...registro, atualizado_em: agora };
      if (i >= 0) lista[i] = novo; else lista.push(novo);
      gravarLocal(d); return novo;
    }
    const novo = { ...registro, id: novoId(), criado_em: agora };
    lista.push(novo); gravarLocal(d); return novo;
  }
  const r = { ...registro }, perdidas = [];
  // Banco ainda sem alguma coluna nova (ex.: lat, posto_id, motor): grava sem ela.
  const tenta = async (op) => {
    for (let i = 0; i < 8; i++) {
      const res = await comPrazo(op());
      const col = colunaFaltando(res.error);
      if (!col || !(col in r)) return res;
      if (r[col]) perdidas.push(col);  // tinha valor e não foi guardado
      delete r[col];
    }
    return comPrazo(op());
  };
  if (r.id) {
    r.atualizado_em = agora;
    const { data, error } = await tenta(() => sb.from(tabela).update(r).eq('id', r.id).select().single());
    if (error) throw traduz(error); return { ...data, _perdidas: perdidas };
  }
  delete r.id;
  const { data, error } = await tenta(() => sb.from(tabela).insert(r).select().single());
  if (error) throw traduz(error); return { ...data, _perdidas: perdidas };
}
function colunaFaltando(e) {
  const m = String(e?.message || '');
  return (m.match(/Could not find the '(\w+)' column/) || m.match(/column "?(\w+)"? of relation .* does not exist/) || m.match(/column \w+\.(\w+) does not exist/) || [])[1] || null;
}

// Dados públicos de um CNPJ (razão social, nome fantasia, endereço). Grátis, sem chave.
export async function buscarCnpj(cnpj) {
  const d = String(cnpj || '').replace(/\D/g, '');
  if (d.length !== 14) throw new Error('O CNPJ tem 14 números.');
  const fontes = [`https://brasilapi.com.br/api/cnpj/v1/${d}`, `https://publica.cnpj.ws/cnpj/${d}`];
  let ultimo = null;
  for (const url of fontes) {
    try {
      const r = await comPrazo(fetch(url), 10000);
      if (r.status === 404) { ultimo = new Error('CNPJ não encontrado na Receita.'); continue; }
      if (r.ok) return await r.json();
      ultimo = new Error('Consulta de CNPJ indisponível agora.');
    } catch { ultimo = new Error('Consulta de CNPJ indisponível agora.'); }
  }
  throw ultimo;
}

export async function excluir(tabela, id) {
  if (modoLocal) { const d = lerLocal(); d[tabela] = d[tabela].filter((x) => x.id !== id); gravarLocal(d); return; }
  const { error } = await comPrazo(sb.from(tabela).delete().eq('id', id));
  if (error) throw traduz(error);
}

// Lê prints da tela de ganhos de um app (99, Lalamove, iFood...) e devolve {corridas, observacao}.
export async function lerPrints(app, imagens, hoje) {
  if (modoLocal) throw new Error('A leitura de print só funciona com o site ligado ao banco.');
  const { data, error } = await comPrazo(sb.functions.invoke('ler-foto', { body: { tipo: 'corrida', app, hoje, imagens } }), 150000,
    'A leitura demorou demais. Tente com menos prints.');
  if (error) {
    let msg = error.message;
    try { const corpo = await error.context?.json?.(); if (corpo?.erro) msg = corpo.erro; } catch { /* corpo sem JSON */ }
    if (/Foto inválida/.test(msg)) msg = 'Atualize a função ler-foto no Supabase para ler prints de corrida.';
    throw new Error(msg);
  }
  if (data?.erro) throw new Error(data.erro);
  return data.leitura;
}

// Lê a nota fiscal de alimentação: itens com Comida/Bebida e tipo.
export async function lerNotaAlimentacao(base64) {
  if (modoLocal) throw new Error('A leitura por foto só funciona com o site ligado ao banco.');
  const { data, error } = await comPrazo(sb.functions.invoke('ler-foto', { body: { tipo: 'alimentacao', imagem: base64, media_type: 'image/jpeg' } }), 60000,
    'A leitura demorou demais. Tente de novo.');
  if (error) {
    let msg = error.message;
    try { const corpo = await error.context?.json?.(); if (corpo?.erro) msg = corpo.erro; } catch { /* corpo sem JSON */ }
    if (/Foto inválida/.test(msg)) msg = 'Atualize a função ler-foto no Supabase para ler notas de alimentação.';
    throw new Error(msg);
  }
  if (data?.erro) throw new Error(data.erro);
  return data.leitura;
}

// Lê uma foto (hodômetro, bomba ou nota fiscal) pela função "ler-foto" do Supabase.
export async function lerFoto(tipo, base64, mediaType = 'image/jpeg') {
  if (modoLocal) throw new Error('A leitura por foto só funciona com o site ligado ao banco.');
  const { data, error } = await comPrazo(sb.functions.invoke('ler-foto', { body: { tipo, imagem: base64, media_type: mediaType } }), 60000,
    'A leitura demorou demais. Tente de novo.');
  if (error) {
    let msg = error.message;
    try { const corpo = await error.context?.json?.(); if (corpo?.erro) msg = corpo.erro; } catch { /* corpo sem JSON */ }
    if (/Failed to send|Function not found|404/i.test(msg)) msg = 'A leitura por foto ainda não foi ativada no Supabase.';
    throw new Error(msg);
  }
  if (data?.erro) throw new Error(data.erro);
  return data.leitura;
}

// ---------- calculadora de corrida particular ----------
// Só as partes do painel usadas no custo do carro e no trânsito por hora.
export async function carregarPainel() {
  if (modoLocal) return lerLocal().painel_dados || [];
  const { data, error } = await comPrazo(sb.from('painel_dados').select('colecao,id,dados').in('colecao', ['arquivo', 'doc', 'frota/veiculos']), 30000);
  if (error) throw traduz(error);
  return data;
}
// Guarda um ajuste (documento) em painel_dados: vale para todos os aparelhos.
export async function salvarDoc(id, dados) {
  const linha = { colecao: 'doc', id, dados };
  if (modoLocal) { const d = lerLocal(); d.painel_dados = (d.painel_dados || []).filter((x) => !(x.colecao === 'doc' && x.id === id)).concat(linha); gravarLocal(d); return; }
  const { error } = await comPrazo(sb.from('painel_dados').upsert({ ...linha, atualizado_em: new Date().toISOString() }, { onConflict: 'colecao,id' }));
  if (error) throw traduz(error);
}
// Função "rota" (TomTom, trânsito previsto). Devolve null quando não está ativa ou falhou: aí vale o OpenStreetMap.
let rotaAtiva = !modoLocal;
async function funcaoRota(corpo) {
  if (!rotaAtiva) return null;
  try {
    const { data, error } = await comPrazo(sb.functions.invoke('rota', { body: corpo }), 12000);
    if (data?.semChave || error?.context?.status === 404 && !(await error.context.json().catch(() => null))?.erro) { rotaAtiva = false; return null; }
    return error || data?.erro ? null : data;
  } catch { return null; }
}
export async function buscarLugares(q, perto) {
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
export async function buscarRota(de, para, saida) {
  const t = await funcaoRota({ tipo: 'rota', de, para, saida });
  if (t?.km) return { km: t.km, minutos: t.minutos, livre: t.livre, previsto: true, linha: t.linha || null, folga: 30 };
  for (const base of ['https://router.project-osrm.org', 'https://routing.openstreetmap.de/routed-car']) {
    try {
      const r = await comPrazo(fetch(`${base}/route/v1/driving/${de.lng},${de.lat};${para.lng},${para.lat}?overview=full&geometries=geojson`), 15000);
      const x = r.ok && (await r.json()).routes?.[0];
      if (x) return { km: x.distance / 1000, minutos: x.duration / 60, livre: x.duration / 60, previsto: false, linha: x.geometry?.coordinates || null };
    } catch { /* tenta o próximo */ }
  }
  throw new Error('Não consegui calcular a rota. Digite km e minutos.');
}
