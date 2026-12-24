// Coleta feita no próprio computador: corridas da Uber pela extensão do Chrome e prints da 99 de uma pasta.
// Mesmas regras de noite.py/append.py (a coleta feita pelo Claude): os dois caminhos têm de dar a mesma linha.
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const brl = (s) => (s ? Number(String(s).replace(/[^\d,-]/g, '').replace(',', '.')) || 0 : 0);
export function minutosDe(s) {
  const p = (re) => Number(String(s || '').match(re)?.[1] || 0);
  return r2(p(/(\d+)\s?h/) * 60 + p(/(\d+)\s?min/) + p(/(\d+)\s?seg/) / 60);
}
const TIPOS = { 'Uber X': 'UberX', Comfort: 'UberComfort', Prioridade: 'UberX Prioridade' };
// Hora de Brasília (UTC-3, sem horário de verão).
const quando = (seg) => { const d = new Date((seg - 10800) * 1000), i = d.toISOString(); return { data: i.slice(0, 10), inicio: i.slice(11, 16), hora: d.getUTCHours(), dia_semana: d.getUTCDay() }; };
const base = (f, seg) => ({ id: 'u_' + f.uuid.slice(0, 8), ...quando(seg), motorista: 'André', carro: 'Versa', app: 'Uber', deslocamento: 0, adic_combustivel: 0, origem: f.o || '', destino: f.d || '' });

export function linhaUber(f, viagem) {
  const c = {};
  const soma = (l, pre) => { for (const i of l || []) { const k = pre + String(i.label || '').trim(); c[k] = (c[k] || 0) + brl(i.formattedValue); if (i.items) soma(i.items, k + '>'); } };
  for (const card of viagem.cards) if (card.type === 'TripBreakdownCardV2') soma(card.itens, 'M:'); else if (card.type === 'TripAllPartiesBreakdownCard') soma(card.itens, 'T:');
  const v = (k) => c[k] || 0, junta = (re) => Object.entries(c).reduce((s, [k, x]) => (re.test(k) ? s + x : s), 0);
  const dinamico = r2(junta(/^M:Preço>.*din/i)), espera = r2(junta(/^M:Preço>.*espera/i)), prioridade = r2(junta(/^M:Preço>.*prioridade/i));
  const tarifa = r2(v('M:Preço') - dinamico - espera - prioridade);
  const dinheiro = r2(-junta(/Dinheiro recebido/));
  const linha = {
    ...base(f, viagem.requestedAt), duracao_min: minutosDe(f.dur), km: Number(String(f.km || '').split(/\s/)[0]) || 0,
    tipo: (TIPOS[f.titulo] || f.titulo) + (/CANCEL/.test(f.status || '') ? ' (cancelada)' : ''),
    pagamento: dinheiro > 0 ? 'Dinheiro' : 'Direto', pago_usuario: r2(v('T:Pagamentos de usuários')), tarifa, taxa_app: r2(-v('T:Valor pago à Uber')) + 0,
    dinamico, promocao: r2(v('M:Promoção')), pedagio: r2(v('M:Pedágio') + v('M:Reembolsos>Pedágio')), prioridade, espera, gorjeta: r2(v('M:Gorjeta')),
  };
  if (dinheiro > 0) return recebeu({ ...linha, dinheiro_app: dinheiro, gorjeta_app: linha.gorjeta }, Math.ceil(r2(dinheiro) / 2 - 1e-9) * 2);
  return { ...linha, recebido: total(linha) };
}
const total = (l) => r2(l.tarifa + l.dinamico + l.espera + l.prioridade + l.gorjeta);
// Corrida em dinheiro: o que passou do valor do app é gorjeta. Pagou menos: sem gorjeta (vira débito dele na Uber).
export function recebeu(linha, valor, pagamento = 'Dinheiro') {
  const l = { ...linha, pagamento, pago_usuario: r2(valor), gorjeta: r2((linha.gorjeta_app || 0) + Math.max(0, valor - linha.dinheiro_app)) };
  return { ...l, recebido: total(l) };
}
// Missão paga aparece duas vezes na lista (QUEST e MISC com o mesmo valor): entra uma vez, pelo item MISC.
export function linhasBonus(feed) {
  const missoes = feed.filter((f) => f.type === 'QUEST' && brl(f.total) > 0);
  return feed.filter((f) => f.type === 'MISC' && brl(f.total) > 0).flatMap((f) => {
    const m = missoes.find((q) => brl(q.total) === brl(f.total)); if (!m) return [];
    const valor = brl(f.total), titulo = String(m.titulo || '').replace(/^Missão de\s*/i, '');
    return [{ ...base(f, f.em), duracao_min: 0, km: 0, tipo: `Bônus de missão (${titulo})`, pagamento: 'Direto', pago_usuario: 0, tarifa: valor, taxa_app: 0,
      dinamico: 0, promocao: 0, pedagio: 0, prioridade: 0, espera: 0, gorjeta: 0, recebido: valor }];
  });
}
export function linhasNovas({ feed, viagens }, conhecidas) {
  const ja = new Set(conhecidas);
  const viagem = feed.filter((f) => viagens[f.uuid]).map((f) => linhaUber(f, viagens[f.uuid]));
  return [...viagem, ...linhasBonus(feed)].filter((l) => !ja.has(l.id.slice(2))).sort((a, b) => (a.data + a.inicio).localeCompare(b.data + b.inicio));
}
// Semanas a consultar (segunda a segunda): da semana anterior à última corrida guardada até hoje, no máximo 5.
export function semanas(ultimaData, hoje) {
  const dia = (s) => new Date(s + 'T12:00:00Z'), iso = (d) => d.toISOString().slice(0, 10);
  const segunda = (d) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
  const mais = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };
  const fim = segunda(dia(hoje)), l = [];
  const ini = ultimaData ? mais(segunda(dia(ultimaData < hoje ? ultimaData : hoje)), 0) : mais(fim, -7);
  for (let s = fim; l.length < 5 && (s >= ini || l.length < 2); s = mais(s, -7)) l.push([iso(s), iso(mais(s, 7))]);
  return l;
}

// ---------- extensão ----------
export const temExtensao = () => !!document.documentElement.dataset.dryverExtensao;
const ERROS = {
  login: 'A Uber pediu login. Entre na aba que abriu e toque de novo em Coletar corridas.',
  bloqueio: 'A Uber recusou a consulta. Espere algumas horas e tente de novo.',
  ocupada: 'Já existe uma coleta em andamento.', demorou: 'A página da Uber demorou demais para abrir.',
  recarregar: 'A extensão foi atualizada. Recarregue esta página.', interrompida: 'A extensão parou no meio. Tente de novo.',
};
export const textoErro = (e) => ERROS[e] || (/error page/.test(e) && 'A página da Uber não abriu. Confira a internet.') || 'A extensão não conseguiu ler a Uber (' + e + ').';
export function lerUber(params, andamento) {
  return new Promise((ok, erro) => {
    const id = crypto.randomUUID();
    let prazo; const renova = () => { clearTimeout(prazo); prazo = setTimeout(() => fim(erro, new Error('A extensão não respondeu.')), 60000); };
    const fim = (fn, v) => { clearTimeout(prazo); removeEventListener('message', ouve); fn(v); };
    const ouve = (e) => {
      if (e.source !== window || e.data?.dryver !== 'extensao' || e.data.id !== id) return;
      renova();
      if (e.data.tipo === 'andamento') andamento?.(e.data.texto);
      else if (e.data.tipo === 'pronto') fim(ok, e.data.dados);
      else fim(erro, new Error(textoErro(e.data.erro)));
    };
    addEventListener('message', ouve); renova();
    postMessage({ dryver: 'coletar-uber', id, params }, location.origin);
  });
}

// ---------- pasta dos prints (só Chrome/Edge no computador) ----------
export const temPasta = () => 'showDirectoryPicker' in window;
function guarda(modo, fn) {
  return new Promise((ok, erro) => {
    const a = indexedDB.open('dryver-pasta', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('p');
    a.onerror = () => erro(a.error);
    a.onsuccess = () => { const t = a.result.transaction('p', modo), q = fn(t.objectStore('p')); t.oncomplete = () => { ok(q.result); a.result.close(); }; t.onerror = () => erro(t.error); };
  });
}
export const pastaSalva = () => guarda('readonly', (s) => s.get('prints')).catch(() => null);
export async function escolhePasta() {
  const p = await window.showDirectoryPicker({ id: 'prints99', mode: 'read' });
  await guarda('readwrite', (s) => s.put(p, 'prints')).catch(() => {});
  return p;
}
// Sem ninguém no PC para responder: só usa a pasta se o Chrome já deixou.
export async function pastaLiberada() {
  const p = temPasta() && await pastaSalva();
  return p && (await p.queryPermission({ mode: 'read' }).catch(() => '')) === 'granted' ? p : null;
}
// Precisa rodar logo depois do toque: é quando o Chrome aceita perguntar.
export async function liberaPasta(p) {
  return (await p.queryPermission({ mode: 'read' })) === 'granted' || (await p.requestPermission({ mode: 'read' })) === 'granted';
}
export async function printsNovos(p, lidos) {
  const ja = new Set(lidos), l = [];
  for await (const [nome, h] of p.entries()) if (h.kind === 'file' && /\.(jpe?g|png|webp)$/i.test(nome) && !ja.has(nome)) l.push(await h.getFile());
  return l.sort((a, b) => a.lastModified - b.lastModified);
}
