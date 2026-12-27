// @ts-nocheck
// Edge Function "avisos": manda notificações do dryver para o celular (web push).
// GERADO por ferramentas/monta_avisos.mjs. Não edite aqui: mude js/manutencao.js ou ferramentas/avisos/ e gere de novo.
// Publicar com "Verify JWT" DESLIGADO: a própria função confere o login do site e o segredo do agendamento. Não precisa de segredos.
import { createClient } from "npm:@supabase/supabase-js@2";

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const reais = (v) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
// Cuidado com o carro: contas puras (sem tela e sem banco) do plano de manutenção, das contas com vencimento e do custo do ano.

// k: chave fixa do serviço. tipo: o tipo de despesa lançado ao marcar "Feito".
// Os intervalos NÃO ficam aqui: cada carro tem os seus, com a origem (manual, oficina...) escrita ao lado.
const SERVICOS = [
  ['oleo', 'Óleo do motor', 'Troca de óleo'], ['filtro_oleo', 'Filtro de óleo', 'Troca de óleo'], ['filtro_ar', 'Filtro de ar', 'Manutenção'],
  ['filtro_cabine', 'Filtro de cabine (ar-condicionado)', 'Manutenção'], ['filtro_combustivel', 'Filtro de combustível', 'Manutenção'],
  ['velas', 'Velas de ignição', 'Manutenção'], ['correia', 'Correias', 'Manutenção'], ['fluido_freio', 'Fluido de freio', 'Freios'],
  ['freios', 'Pastilhas, discos e lonas', 'Freios'], ['arrefecimento', 'Fluido de arrefecimento', 'Manutenção'], ['cambio', 'Fluido do câmbio', 'Manutenção'],
  ['rodizio', 'Rodízio de pneus', 'Pneus'], ['pneus', 'Troca de pneus', 'Pneus'], ['alinhamento', 'Alinhamento e balanceamento', 'Pneus'],
  ['suspensao', 'Suspensão e direção', 'Manutenção'], ['bateria', 'Bateria', 'Manutenção'],
].map(([k, nome, tipo]) => ({ k, nome, tipo }));
// Intervalos de fábrica, lidos no livreto "Garantia e Manutenção" da Nissan para carros flex (maio de 2015), que cita o Versa.
// [km, meses, página]. O livreto conta como uso severo o trânsito pesado e o uso comercial (táxi, entrega). É anterior ao manual de 2019:
// a tela pede para conferir. Câmbio, pneus e bateria não têm intervalo de troca que sirva para qualquer Versa e ficam em branco.
// https://www.nissan.com.br/content/dam/Nissan/br/manuais/March-active/2015/MG_prod_flex__unico_-06-05-201_sbsr1a7d6c30586d89447e03f7fb54d3431834579fa5fa676c23.pdf
const NISSAN = {
  oleo: [[10000, 12, 'M-6'], [5000, 6, 'M-8']], filtro_oleo: [[10000, 12, 'M-6'], [5000, 6, 'M-8']], filtro_ar: [[10000, 12, 'M-6'], [10000, 12, 'M-8']],
  filtro_cabine: [[10000, 12, 'M-7']], filtro_combustivel: [[10000, 12, 'M-6']], velas: [[100000, null, 'M-6', 'platina ou irídio']], correia: [[40000, 24, 'M-6', 'inspeção']],
  fluido_freio: [[null, 24, 'M-7']], freios: [[10000, 12, 'M-7', 'inspeção'], [5000, 6, 'M-8', 'inspeção']], arrefecimento: [[80000, 96, 'M-6']],
  rodizio: [[10000, 12, 'M-7', 'se necessário']], alinhamento: [[10000, 12, 'M-7', 'inspeção']], suspensao: [[10000, 12, 'M-7', 'inspeção'], [10000, 6, 'M-8', 'inspeção']],
};
const temFabrica = (nome) => /versa/i.test(nome || '');
function deFabrica(k, severo) {
  const l = NISSAN[k]; if (!l) return { km: null, meses: null, origem: null };
  const usaSevero = severo && l[1], [km, meses, pag, nota] = usaSevero ? l[1] : l[0];
  return { km, meses, origem: `Livreto Nissan flex 2015, pág. ${pag}${l[1] ? (usaSevero ? ', uso severo' : ', uso normal') : ''}${nota ? ` (${nota})` : ''}` };
}
const TIPOS_SERVICO = ['Troca de óleo', 'Manutenção', 'Pneus', 'Freios', 'Revisão', 'Alinhamento e balanceamento', 'Peças'];
const servico = (k) => SERVICOS.find((s) => s.k === k);
const FOLGA_KM = 1000, FOLGA_DIAS = 30;

const DIA = 864e5;
const dia = (iso) => Date.parse(iso + 'T12:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / DIA);
const somaDias = (data, n) => iso(dia(data) + n * DIA);
// Mesmo dia N meses depois; 31/01 + 1 mês = 28 ou 29/02.
function somaMeses(data, n) {
  const [a, m, d] = data.split('-').map(Number), ult = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return iso(Date.UTC(a, m - 1 + n, Math.min(d, ult), 12));
}

// Leituras do hodômetro de um carro, em ordem de data: abastecimentos, despesas, jornadas e corridas particulares.
function leituras(vId, { abastecimentos = [], despesas = [], jornadas = [], corridas = [] }) {
  const l = [], poe = (data, km) => { if (data && num(km) > 0) l.push({ data, km: num(km) }); };
  const meu = (x) => x.veiculo_id === vId;
  [...abastecimentos, ...despesas].filter(meu).forEach((x) => poe(x.data, x.odometro));
  jornadas.filter(meu).forEach((x) => { const loc = (t) => (t ? new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) : null); poe(loc(x.inicio), x.km_inicio); poe(loc(x.fim), x.km_fim); });
  corridas.filter(meu).forEach((x) => { poe(x.data, x.km_inicio); poe(x.data, x.km_fim); });
  return l.sort((a, b) => a.data.localeCompare(b.data) || a.km - b.km);
}
// Km por dia nos últimos 90 dias (ou em todo o histórico, se faltar leitura), o último km lido e o estimado para hoje.
function ritmo(ls, hoje, janela = 90) {
  if (!ls.length) return { km: null, porDia: null, hoje: null, data: null };
  const topo = ls.reduce((m, x) => (x.km > m.km || (x.km === m.km && x.data > m.data) ? x : m));
  const taxa = (l) => { const a = l[0], d = a && diasEntre(a.data, topo.data); return d >= 14 && topo.km > a.km ? (topo.km - a.km) / d : null; };
  const lim = somaDias(topo.data, -janela), porDia = taxa(ls.filter((x) => x.data >= lim)) ?? taxa(ls);
  const passou = Math.max(0, diasEntre(topo.data, hoje));
  return { km: topo.km, data: topo.data, porDia, hoje: Math.round(topo.km + (porDia || 0) * passou) };
}

// Registros de serviço = despesas de manutenção + o que o botão "Feito" anotou (itens, peças, garantia), guardado com o id da despesa.
// As outras parcelas de um serviço (contas pagas da oficina) não são serviços novos.
function historico(vId, despesas, servicos, contas = []) {
  const extra = new Map(servicos.map((s) => [s.id, s])), parcela = new Set(contas.filter((c) => c.tipo === 'Oficina').map((c) => c.despesa_id).filter(Boolean));
  return despesas.filter((d) => d.veiculo_id === vId && !parcela.has(d.id) && (extra.has(d.id) || TIPOS_SERVICO.includes(d.tipo)))
    .map((d) => ({ ...d, extra: extra.get(d.id) || null, km: num(d.odometro) }))
    .sort((a, b) => b.data.localeCompare(a.data) || (b.km || 0) - (a.km || 0));
}
// Última vez que o serviço foi feito: marcado em "Feito", ou uma troca de óleo antiga com km (parcela sem km não é troca nova), ou a informada no plano.
function ultimaVez(item, hist) {
  const h = hist.filter((d) => d.extra?.itens?.includes(item.k) || (!d.extra && item.k === 'oleo' && d.tipo === 'Troca de óleo' && d.km));
  const l = h.map((d) => ({ data: d.data, km: d.km, despesa: d.id }));
  if (item.ult_data || num(item.ult_km)) l.push({ data: item.ult_data || null, km: num(item.ult_km) });
  return l.sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.km || 0) - (a.km || 0))[0] || null;
}
// Situação de um item do plano. Vale o limite (km ou meses) que chegar primeiro.
// estado: 'vencido' | 'proximo' | 'ok' | 'sem_intervalo' | 'sem_registro'
function situacao(item, ult, r, hoje) {
  const ikm = num(item.km), im = num(item.meses), base = { item, ult, limKm: null, limData: null, faltaKm: null, faltaDias: null, previsto: null };
  if (!ikm && !im) return { ...base, estado: 'sem_intervalo' };
  const limKm = ikm && ult?.km ? ult.km + ikm : null, limData = im && ult?.data ? somaMeses(ult.data, im) : null;
  if (limKm == null && !limData) return { ...base, estado: 'sem_registro' };
  const faltaKm = limKm != null && r.hoje != null ? limKm - r.hoje : null, faltaDias = limData ? diasEntre(hoje, limData) : null;
  const porKm = faltaKm != null && r.porDia ? somaDias(hoje, Math.floor(faltaKm / r.porDia)) : null;
  const previsto = [porKm, limData].filter(Boolean).sort()[0] || null;
  const venceu = (faltaKm != null && faltaKm <= 0) || (faltaDias != null && faltaDias <= 0);
  const perto = (faltaKm != null && faltaKm <= FOLGA_KM) || (faltaDias != null && faltaDias <= FOLGA_DIAS);
  return { ...base, limKm, limData, faltaKm, faltaDias, previsto, estado: venceu ? 'vencido' : perto ? 'proximo' : 'ok' };
}
const ORDEM = { vencido: 0, proximo: 1, ok: 2, sem_registro: 3, sem_intervalo: 4 };
function plano(vId, itens, despesas, servicos, contas, r, hoje) {
  const h = historico(vId, despesas, servicos, contas);
  return itens.filter((i) => i.veiculo_id === vId).map((i) => situacao(i, ultimaVez(i, h), r, hoje))
    .sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado] || (a.previsto || '9').localeCompare(b.previsto || '9') || a.item.nome.localeCompare(b.item.nome, 'pt-BR'));
}
const milhar = (n) => Math.abs(Math.round(n)).toLocaleString('pt-BR');
const br = (d) => d.split('-').reverse().join('/');
function textoSituacao(s) {
  if (s.estado === 'sem_intervalo') return 'Defina o intervalo';
  if (s.estado === 'sem_registro') return 'Informe quando foi feito pela última vez';
  const p = [];
  if (s.faltaKm != null) p.push(s.faltaKm <= 0 ? `passou ${milhar(s.faltaKm)} km` : `faltam ${milhar(s.faltaKm)} km`);
  if (s.faltaDias != null) p.push(s.faltaDias < 0 ? `venceu em ${br(s.limData)}` : s.faltaDias === 0 ? 'vence hoje' : `limite ${br(s.limData)}`);
  if (s.estado !== 'vencido' && s.previsto && s.previsto !== s.limData) p.push(`por volta de ${br(s.previsto)}`);
  return p.join(' · ') || `aos ${milhar(s.limKm)} km`;
}
// Mensagem de WhatsApp para a oficina: só o carro, o km e o que está vencido ou perto. Nada de valores.
function textoMecanico(carro, km, lista) {
  const l = lista.filter((s) => s.estado === 'vencido' || s.estado === 'proximo');
  if (!l.length) return null;
  const linha = (s) => `• ${s.item.nome}${s.estado === 'vencido' ? ' (vencido)' : ''}` + ([s.limKm ? `${milhar(s.limKm)} km` : '', s.limData ? br(s.limData) : ''].filter(Boolean).map((x, i) => (i ? ' ou ' : ': ') + x).join(''));
  return `Serviços do ${carro}${km ? `, hoje com cerca de ${milhar(km)} km` : ''}:\n\n${l.map(linha).join('\n')}\n\nPode me passar um orçamento?`;
}

// ---------- contas do carro ----------
const TIPOS_CONTA = ['IPVA', 'Licenciamento', 'Seguro', 'Multa', 'Parcela do carro', 'Oficina', 'Outro'];
// Tipo da despesa criada quando a conta é paga.
const DESPESA_DA_CONTA = { IPVA: 'IPVA / licenciamento', Licenciamento: 'IPVA / licenciamento', Seguro: 'Seguro', Multa: 'Multa', 'Parcela do carro': 'Parcela', Oficina: 'Manutenção', Outro: 'Outro' };
function situacaoConta(c, hoje) {
  if (c.pago_em) return { estado: 'pago', dias: null, texto: `Paga em ${br(c.pago_em)}` };
  const d = diasEntre(hoje, c.vencimento);
  return { dias: d, estado: d < 0 ? 'vencido' : d <= FOLGA_DIAS ? 'proximo' : 'ok',
    texto: d < 0 ? `Venceu em ${br(c.vencimento)}` : d === 0 ? 'Vence hoje' : `Vence em ${br(c.vencimento)}${d <= FOLGA_DIAS ? ` (${d} ${d === 1 ? 'dia' : 'dias'})` : ''}` };
}
// N parcelas iguais, uma por mês, a partir do primeiro vencimento.
const parcelas = (conta, n, grupo, de = 1) => Array.from({ length: Math.max(1, n - de + 1) }, (_, i) => ({
  ...conta, vencimento: somaMeses(conta.vencimento, i), ...(n > 1 ? { parcela: de + i, parcelas: n, grupo } : {}) }));

// ---------- custo do ano ----------
const GRUPOS = [['Combustível', null], ['Manutenção', TIPOS_SERVICO], ['IPVA e licenciamento', ['IPVA / licenciamento', 'IPVA e licenciamento']], ['Seguro', ['Seguro']], ['Pedágio e estacionamento', ['Pedágio', 'Estacionamento']],
  ['Lavagem', ['Lavagem']], ['Multas', ['Multa']], ['Parcela do carro', ['Parcela', 'Aluguel ou parcela']], ['Outros', ['Outro', 'Outros']]];
// Uso = o que o carro gasta para rodar. Fora do uso: multa, parcela do carro e outros.
const USO = new Set(['Combustível', 'Manutenção', 'IPVA e licenciamento', 'Seguro', 'Pedágio e estacionamento', 'Lavagem']);
const grupoDe = (tipo) => (GRUPOS.find(([, t]) => t?.includes(tipo)) || [])[0] || null;
// Gasto real de "de" até hoje + projeção de hoje até "ate". Combustível, manutenção, pedágio e lavagem seguem a média dos últimos
// 12 meses (ou do período que houver, com 30 dias no mínimo); seguro, multa e parcelas só somam o que está em contas a pagar.
// custos: [{ data, tipo ('Combustível' ou o tipo da despesa), valor }] já sem repetição. Alimentação não é custo do carro.
// fixos: { ipva, seguro } por ano, informados no painel; valem quando não há lançamento nem conta desse tipo no período.
const MEDIA = ['Combustível', 'Manutenção', 'Pedágio e estacionamento', 'Lavagem'];
function custoPeriodo(de, ate, custos, contas, fixos, hoje) {
  const g = Object.fromEntries(GRUPOS.map(([n]) => [n, { nome: n, uso: USO.has(n), gasto: 0, falta: 0, informado: false }]));
  const cs = custos.map((c) => ({ ...c, valor: num(c.valor) || 0, grupo: c.tipo === 'Combustível' ? c.tipo : grupoDe(c.tipo) })).filter((c) => c.grupo && c.data <= hoje);
  const soma = (l) => l.reduce((t, c) => t + c.valor, 0);
  for (const c of cs) if (c.data >= de) g[c.grupo].gasto += c.valor;
  const rec = cs.filter((c) => c.data > somaDias(hoje, -365)), ini = rec.reduce((m, c) => (c.data < m ? c.data : m), hoje), nd = diasEntre(ini, hoje) + 1;
  const resta = Math.max(0, diasEntre(hoje, ate));
  for (const [n, x] of Object.entries(g)) {
    const abertas = soma(contas.filter((c) => !c.pago_em && c.vencimento <= ate && (grupoDe(DESPESA_DA_CONTA[c.tipo]) || 'Outros') === n).map((c) => ({ valor: num(c.valor) || 0 })));
    const media = MEDIA.includes(n) && nd >= 30 ? soma(rec.filter((c) => c.grupo === n)) / nd * resta : 0;
    x.falta = Math.max(media, abertas);  // a parcela da oficina já faz parte da média de manutenção
    const f = num(n === 'Seguro' ? fixos.seguro : n === 'IPVA e licenciamento' ? fixos.ipva : 0);
    if (f > 0 && !x.gasto && !x.falta) { x.informado = true; if (de <= hoje) x.gasto = f; else x.falta = f; }
  }
  const linhas = Object.values(g).map((x) => ({ ...x, total: x.gasto + x.falta })).filter((x) => x.total > 0.005);
  const tot = (l) => ({ gasto: l.reduce((t, x) => t + x.gasto, 0), total: l.reduce((t, x) => t + x.total, 0) });
  return { linhas, dias: nd, uso: tot(linhas.filter((x) => x.uso)), bolso: tot(linhas) };
}
const resumoServico = (h) => [h.km ? milhar(h.km) + ' km' : '', h.local, reais(num(h.extra?.total) ?? num(h.valor))].filter(Boolean).join(' · ');

// ---------- avisos no celular ----------
// O que merece aviso hoje. enviados: { id: marca } do último envio. Cada marca avisa uma vez: perto (30 dias ou 1.000 km),
// 7 dias, véspera ou dia, vencido e, daí em diante, uma vez por semana.
function avisosDoDia(planos, contas, enviados, hoje) {
  const novos = [], marcas = {}, semana = Math.floor(dia(hoje) / DIA / 7);
  const ve = (id, nome, texto, estado, dias) => {
    if (estado !== 'vencido' && estado !== 'proximo') return;
    const m = estado === 'vencido' ? 'v' : dias != null && dias <= 1 ? 'd1' : dias != null && dias <= 7 ? 'd7' : 'p', ant = enviados[id];
    const repete = m === 'v' && ant?.m === 'v' && semana > ant.s;
    if (ant?.m !== m || repete) { novos.push({ nome, texto, estado }); marcas[id] = { m, s: semana }; } else marcas[id] = ant;
  };
  for (const s of planos) ve('i:' + s.item.id, s.item.nome, textoSituacao(s), s.estado, s.faltaDias);
  for (const c of contas) { const s = situacaoConta(c, hoje); ve('c:' + c.id, [c.tipo === 'Outro' && c.descricao ? c.descricao : c.tipo, c.parcela ? `${c.parcela}/${c.parcelas}` : ''].filter(Boolean).join(' '), `${s.texto}, ${reais(num(c.valor))}`, s.estado, s.dias); }
  return { novos: novos.sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado]), marcas };
}
function textoAviso(novos) {
  if (!novos.length) return null;
  if (novos.length === 1) return { titulo: novos[0].nome, corpo: novos[0].texto };
  return { titulo: `${novos.length} avisos do carro`, corpo: novos.slice(0, 4).map((n) => `${n.nome}: ${n.texto}`).join('\n') + (novos.length > 4 ? `\ne mais ${novos.length - 4}` : '') };
}

// Web Push sem biblioteca: cifra da mensagem (RFC 8291, aes128gcm) e assinatura VAPID (RFC 8292), só com WebCrypto.
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (t) => Uint8Array.from(atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const junta = (...p) => { const o = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const utf = (t) => new TextEncoder().encode(t);
const EC = { name: 'ECDH', namedCurve: 'P-256' }, ES = { name: 'ECDSA', namedCurve: 'P-256' };
async function hkdf(salt, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
// fixo: { salt, par } só no teste, para conferir com o exemplo da RFC.
async function cifra(texto, p256dh, auth, fixo = {}) {
  const ua = deB64(p256dh), par = fixo.par || await crypto.subtle.generateKey(EC, true, ['deriveBits']), salt = fixo.salt || crypto.getRandomValues(new Uint8Array(16));
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), chaveUa = await crypto.subtle.importKey('raw', ua, EC, false, []);
  const segredo = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: chaveUa }, par.privateKey, 256));
  const ikm = await hkdf(deB64(auth), segredo, junta(utf('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salt, ikm, utf('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, utf('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, junta(utf(texto), new Uint8Array([2]))));
  return junta(salt, new Uint8Array([0, 0, 16, 0, 65]), as, c);
}
async function novasChaves() {
  const p = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', p.publicKey)), privada: await crypto.subtle.exportKey('jwk', p.privateKey) };
}
async function vapid(endpoint, chaves, agora = Date.now()) {
  const corpo = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: 'https://dryver.ynfra.pro' }].map((o) => b64(utf(JSON.stringify(o)))).join('.');
  const k = await crypto.subtle.importKey('jwk', chaves.privada, ES, false, ['sign']);
  return `vapid t=${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, utf(corpo)))}, k=${chaves.publica}`;
}
// Devolve o status do serviço de push. 404 e 410: o aparelho cancelou os avisos.
async function envia(ap, mensagem, chaves) {
  const r = await fetch(ap.endpoint, { method: 'POST', signal: AbortSignal.timeout(10000), body: await cifra(JSON.stringify(mensagem), ap.p256dh, ap.auth),
    headers: { Authorization: await vapid(ap.endpoint, chaves), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' } });
  await r.body?.cancel();
  return r.status;
}

// ---------- função ----------
const ORIGENS = ["https://dryver.ynfra.pro", "http://localhost:8765"];
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SECRETA = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const banco = createClient(URL_SB, SECRETA, { auth: { persistSession: false } });

async function tudo(tabela: string, campos = "*", filtro = (q: any) => q) {
  const l: any[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await filtro(banco.from(tabela).select(campos)).order(tabela === "painel_dados" ? "colecao" : "id").order("id").range(de, de + 999);
    if (error) throw new Error(tabela + ": " + error.message);
    l.push(...data);
    if (data.length < 1000) return l;
  }
}
async function config(id: string) {
  const { data, error } = await banco.from("avisos_config").select("valor").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.valor ?? null;
}
const guardaConfig = async (id: string, valor: unknown) => { const { error } = await banco.from("avisos_config").upsert({ id, valor }); if (error) throw new Error(error.message); };
// Cria as chaves no primeiro uso. Se dois pedidos chegarem juntos, vale a que entrou primeiro.
async function chaves() {
  const c = await config("vapid"); if (c) return c;
  await banco.from("avisos_config").upsert({ id: "vapid", valor: await novasChaves() }, { onConflict: "id", ignoreDuplicates: true });
  return await config("vapid");
}
async function manda(aparelhos: any[], msg: unknown) {
  const ks = await chaves(); let ok = 0;
  for (const a of aparelhos) {
    try {
      const s = await envia(a, msg, ks);
      if (s === 404 || s === 410) await banco.from("avisos_aparelhos").delete().eq("endpoint", a.endpoint);
      else if (s < 300) ok++; else console.error("push respondeu", s);
    } catch (e) { console.error("push falhou", (e as Error).message); }
  }
  return ok;
}
async function diario() {
  const aparelhos = await tudoAparelhos();
  if (!aparelhos.length) return { enviados: 0, motivo: "nenhum aparelho" };
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const [veiculos, abastecimentos, despesas, corridas, jornadas, caderno] = await Promise.all([
    tudo("veiculos", "id,nome,ativo"), tudo("abastecimentos", "id,veiculo_id,data,odometro"), tudo("despesas", "id,veiculo_id,data,tipo,valor,odometro"),
    tudo("corridas", "id,veiculo_id,data,km_inicio,km_fim", (q) => q.not("km_inicio", "is", null)), tudo("jornadas", "id,veiculo_id,inicio,fim,km_inicio,km_fim"),
    tudo("painel_dados", "colecao,id,dados", (q) => q.in("colecao", ["manut_item", "manut_servico", "conta_carro"])),
  ]);
  const de = (c: string) => caderno.filter((x) => x.colecao === c).map((x) => ({ ...x.dados, id: x.id }));
  const itens = de("manut_item"), servicos = de("manut_servico"), contas = de("conta_carro"), ativos = veiculos.filter((v) => v.ativo !== false);
  const planos = ativos.flatMap((v) => plano(v.id, itens, despesas, servicos, contas, ritmo(leituras(v.id, { abastecimentos, despesas, corridas, jornadas }), hoje), hoje));
  const { novos, marcas } = avisosDoDia(planos, contas.filter((c) => !c.pago_em && ativos.some((v) => v.id === c.veiculo_id)), (await config("enviados")) || {}, hoje);
  const t = textoAviso(novos);
  const ok = t ? await manda(aparelhos, { ...t, url: "/#carro" }) : 0;
  if (!t || ok) await guardaConfig("enviados", marcas); // nada chegou: tenta de novo amanhã
  return { avisos: novos.length, enviados: ok };
}
const tudoAparelhos = async () => { const { data, error } = await banco.from("avisos_aparelhos").select("endpoint,p256dh,auth"); if (error) throw new Error(error.message); return data; };

Deno.serve(async (req) => {
  const origem = req.headers.get("origin");
  const h = { "Access-Control-Allow-Origin": origem && ORIGENS.includes(origem) ? origem : ORIGENS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const resp = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...h, "Content-Type": "application/json" } });
  try {
    const corpo = await req.json().catch(() => ({}));
    // O agendamento do banco se identifica pelo segredo; o site, pelo login de um membro.
    if (corpo.acao === "diario") {
      const s = (await config("cron"))?.segredo;
      if (!s || req.headers.get("x-segredo") !== s) return resp({ erro: "Sem permissão." }, 403);
      return resp(await diario());
    }
    const sb = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: membro, error } = await sb.rpc("eh_membro");
    if (error || !membro) return resp({ erro: "Usuário sem permissão." }, 403);
    if (corpo.acao === "chave") return resp({ chave: (await chaves()).publica });
    if (corpo.acao === "teste") {
      const meu = (await tudoAparelhos()).filter((a) => a.endpoint === corpo.endpoint);
      if (!meu.length) return resp({ erro: "Este aparelho não está ligado." }, 404);
      return resp({ enviados: await manda(meu, { titulo: "Avisos ligados", corpo: "O dryver avisa por aqui quando algo do carro estiver perto de vencer.", url: "/#carro" }) });
    }
    return resp({ erro: "Pedido inválido." }, 400);
  } catch (e) {
    console.error(e);
    return resp({ erro: "Falha nos avisos." }, 500);
  }
});
