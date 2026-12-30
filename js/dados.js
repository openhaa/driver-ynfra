// Camada de dados: Supabase (padrão) ou "modo local" quando config.js está vazio.
import { comPrazo, criaRota } from './rota.js';
import { coletaAtiva } from './regras.js';
export { comPrazo };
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
// O que já foi visto do tutorial (js/tutorial.js) fica na conta da pessoa: vale no celular e no computador.
export async function lerTutorial() {
  if (modoLocal) return null;
  const { data, error } = await comPrazo(sb.auth.getUser(), 4000);
  if (error) throw traduz(error);
  return data.user?.user_metadata?.tutorial || null;
}
export async function salvarTutorial(tutorial) {
  if (modoLocal) return;
  const { error } = await comPrazo(sb.auth.updateUser({ data: { tutorial } }));
  if (error) throw traduz(error);
}
export function aoMudarSessao(fn) { if (sb) sb.auth.onAuthStateChange((ev, s) => fn(ev, s)); }

const hhmm = (t) => (t ? String(t).slice(0, 5) : null);
// Lugares salvos com nome e orçamentos guardados: linhas de painel_dados, uma coleção para cada.
// Cuidado com o carro (js/manutencao.js) usa a mesma tabela: plano de manutenção, serviços feitos, contas e ficha do carro.
const CADERNO = { lugar: 'lugares', orcamento: 'orcamentos', manut_item: 'itensManut', manut_servico: 'servicos', conta_carro: 'contas', ficha_carro: 'fichas', comprovante: 'comprovantes' };
let caderno = Object.fromEntries(Object.values(CADERNO).map((k) => [k, []]));
async function lerCaderno() {
  let linhas;
  if (modoLocal) linhas = lerLocal().painel_dados || [];
  else {
    const { data, error } = await comPrazo(sb.from('painel_dados').select('colecao,id,dados').in('colecao', Object.keys(CADERNO)));
    if (error) throw traduz(error);
    linhas = data;
  }
  const de = (c) => linhas.filter((x) => x.colecao === c).map((x) => ({ ...x.dados, id: x.id }));
  caderno = Object.fromEntries(Object.entries(CADERNO).map(([c, k]) => [k, de(c)]));
  caderno.lugares.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return caderno;
}
// colecao: uma das chaves de CADERNO. Sem id, cria.
export async function guardar(colecao, registro) {
  const { id = novoId(), ...dados } = registro;
  await salvarLinha(colecao, id, dados);
  const k = CADERNO[colecao], novo = { ...dados, id };
  caderno[k] = caderno[k].filter((x) => x.id !== id).concat(novo);
  return novo;
}
export async function tirar(colecao, id) {
  if (modoLocal) { const d = lerLocal(); d.painel_dados = (d.painel_dados || []).filter((x) => !(x.colecao === colecao && x.id === id)); gravarLocal(d); return; }
  const { error } = await comPrazo(sb.from('painel_dados').delete().eq('colecao', colecao).eq('id', id));
  if (error) throw traduz(error);
}
export const lugaresSalvos = () => caderno.lugares;

export async function carregarTudo() {
  if (modoLocal) return { ...lerLocal(), ...await lerCaderno(), postosAtivo: true, jornadasAtivo: true };
  const rs = await comPrazo(Promise.all([
    sb.from('veiculos').select('*').order('nome'),
    sb.from('abastecimentos').select('*').order('data').order('odometro'),
    sb.from('despesas').select('*').order('data'),
    sb.from('corridas').select('*').order('data').order('inicio'),
  ]));
  for (const r of rs) if (r.error) throw traduz(r.error);
  const [v, a, d, c] = rs.map((r) => r.data);
  // Cadastro de postos (banco/004). Enquanto o SQL não roda, o site funciona sem ele.
  const [p, j, coleta, aConfirmar, cad] = await Promise.all([
    comPrazo(sb.from('postos').select('*').order('nome')).catch((e) => ({ error: e })),
    comPrazo(sb.from('jornadas').select('*').order('inicio')).catch((e) => ({ error: e })),  // banco/005
    lerColeta().catch(() => null),
    lerColetadas().then((l) => l.filter((x) => x.a_confirmar)).catch(() => []),
    lerCaderno().catch(() => caderno),  // falhou: fica com o que já estava lido
  ]);
  return {
    coleta, aConfirmar, ...cad,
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
      if (Array.isArray(r[col]) ? r[col].length : r[col]) perdidas.push(col);  // tinha valor e não foi guardado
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

// Coleta da Uber e da 99 pelo botão da tela inicial: quem coleta é o Chrome do PC, pela extensão. O pedido e o andamento ficam aqui.
export async function lerColeta() {
  if (modoLocal) return null;
  const { data, error } = await comPrazo(sb.from('painel_dados').select('dados').eq('colecao', 'doc').eq('id', 'coleta').maybeSingle());
  if (error) throw traduz(error);
  return data?.dados || null;
}
export async function pedirColeta() {
  if (modoLocal) throw new Error('A coleta só funciona com o site ligado ao banco.');
  const atual = await lerColeta();
  if (coletaAtiva(atual)) return atual;
  const coleta = { status: 'pedida', pedido_em: new Date().toISOString() };
  await salvarDoc('coleta', coleta);
  return coleta;
}

// Corridas da Uber coletadas neste site (extensão). Ficam num bloco só delas, que a importação do Claude não apaga.
const EXT = 'corridas_arquivo#ext';
export async function lerColetadas() {
  if (modoLocal) return [];
  const { data, error } = await comPrazo(sb.from('painel_dados').select('dados').eq('colecao', 'arquivo').eq('id', EXT).maybeSingle());
  if (error) throw traduz(error);
  return data?.dados?.rows || [];
}
// Relê antes de gravar: troca as linhas de mesmo id e junta as novas.
export async function gravarColetadas(linhas) {
  if (modoLocal) throw new Error('A coleta só funciona com o site ligado ao banco.');
  const novas = new Map(linhas.map((l) => [l.id, l])), atuais = await lerColetadas();
  const rows = atuais.map((x) => { const n = novas.get(x.id); novas.delete(x.id); return n || x; }).concat([...novas.values()]);
  const { error } = await comPrazo(sb.from('painel_dados').upsert({ colecao: 'arquivo', id: EXT, dados: { rows }, atualizado_em: new Date().toISOString() }, { onConflict: 'colecao,id' }));
  if (error) throw traduz(error);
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

// ---------- comprovantes (Storage, pasta privada; banco/013) ----------
const PASTA = 'comprovantes';
const semPasta = (e) => (/bucket not found/i.test(e?.message || '') ? new Error('falta rodar o arquivo banco/013 no Supabase.') : traduz(e));
export async function guardarComprovante(despesaId, { nome, blob }) {
  const id = novoId(), tipo = blob.type, c = { id, despesa_id: despesaId, nome, tipo, tamanho: blob.size, criado_em: new Date().toISOString() };
  if (modoLocal) { c.url = await new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(blob); }); return guardar('comprovante', c); }
  c.caminho = `${despesaId}/${id}.${tipo === 'application/pdf' ? 'pdf' : 'jpg'}`;
  const { error } = await comPrazo(sb.storage.from(PASTA).upload(c.caminho, blob, { contentType: tipo }), 60000, 'O envio demorou demais.');
  if (error) throw semPasta(error);
  return guardar('comprovante', c);
}
// Endereço temporário, vale 10 minutos.
export async function linkComprovante(c) {
  if (c.url) return c.url;
  const { data, error } = await comPrazo(sb.storage.from(PASTA).createSignedUrl(c.caminho, 600));
  if (error) throw semPasta(error);
  return data.signedUrl;
}
export async function tirarComprovante(c) {
  if (c.caminho) { const { error } = await comPrazo(sb.storage.from(PASTA).remove([c.caminho])); if (error) throw semPasta(error); }
  await tirar('comprovante', c.id);
}
// ---------- avisos no celular ----------
export async function avisos(acao, mais = {}) {
  const { data, error } = await comPrazo(sb.functions.invoke('avisos', { body: { acao, ...mais } }), 20000);
  if (error) {
    let msg = error.message;
    try { const corpo = await error.context?.json?.(); if (corpo?.erro) msg = corpo.erro; } catch { /* corpo sem JSON */ }
    throw new Error(/Failed to send|not found|404|non-2xx/i.test(msg) ? 'Os avisos ainda não foram ativados no Supabase.' : msg);
  }
  return data;
}
export async function ligarAparelho(a) { const { error } = await comPrazo(sb.from('avisos_aparelhos').upsert(a, { onConflict: 'endpoint' })); if (error) throw traduz(error); }
export async function desligarAparelho(endpoint) { const { error } = await comPrazo(sb.from('avisos_aparelhos').delete().eq('endpoint', endpoint)); if (error) throw traduz(error); }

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

// Lê a nota fiscal de alimentação (itens com Comida/Bebida e tipo) ou a nota da oficina (serviços, peças, km, valor).
export const lerNotaAlimentacao = (base64) => lerNota('alimentacao', base64);
export const lerNotaOficina = (base64, mediaType) => lerNota('oficina', base64, mediaType);
async function lerNota(tipo, base64, mediaType = 'image/jpeg') {
  if (modoLocal) throw new Error('A leitura por foto só funciona com o site ligado ao banco.');
  const { data, error } = await comPrazo(sb.functions.invoke('ler-foto', { body: { tipo, imagem: base64, media_type: mediaType } }), 60000,
    'A leitura demorou demais. Tente de novo.');
  if (error) {
    let msg = error.message;
    try { const corpo = await error.context?.json?.(); if (corpo?.erro) msg = corpo.erro; } catch { /* corpo sem JSON */ }
    if (/Foto inválida/.test(msg)) msg = `Atualize a função ler-foto no Supabase para ler notas de ${tipo === 'oficina' ? 'oficina' : 'alimentação'}.`;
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
export const salvarDoc = (id, dados) => salvarLinha('doc', id, dados);
async function salvarLinha(colecao, id, dados) {
  const linha = { colecao, id, dados };
  if (modoLocal) { const d = lerLocal(); d.painel_dados = (d.painel_dados || []).filter((x) => !(x.colecao === colecao && x.id === id)).concat(linha); gravarLocal(d); return; }
  const { error } = await comPrazo(sb.from('painel_dados').upsert({ ...linha, atualizado_em: new Date().toISOString() }, { onConflict: 'colecao,id' }));
  if (error) throw traduz(error);
}
export const { buscarLugares, buscarRota, acharLugar, buscarTrechos } = criaRota(modoLocal ? null : sb, lugaresSalvos);
