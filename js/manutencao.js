// Cuidado com o carro: contas puras (sem tela e sem banco) do plano de manutenção, das contas com vencimento e do custo do ano.
import { num, reais } from './regras.js';

// k: chave fixa do serviço. tipo: o tipo de despesa lançado ao marcar "Feito".
// Os intervalos NÃO ficam aqui: cada carro tem os seus, com a origem (manual, oficina...) escrita ao lado.
export const SERVICOS = [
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
export const temFabrica = (nome) => /versa/i.test(nome || '');
export function deFabrica(k, severo) {
  const l = NISSAN[k]; if (!l) return { km: null, meses: null, origem: null };
  const usaSevero = severo && l[1], [km, meses, pag, nota] = usaSevero ? l[1] : l[0];
  return { km, meses, origem: `Livreto Nissan flex 2015, pág. ${pag}${l[1] ? (usaSevero ? ', uso severo' : ', uso normal') : ''}${nota ? ` (${nota})` : ''}` };
}
export const TIPOS_SERVICO = ['Troca de óleo', 'Manutenção', 'Pneus', 'Freios', 'Revisão', 'Alinhamento e balanceamento', 'Peças'];
export const servico = (k) => SERVICOS.find((s) => s.k === k);
export const FOLGA_KM = 1000, FOLGA_DIAS = 30;

const DIA = 864e5;
const dia = (iso) => Date.parse(iso + 'T12:00Z');
const iso = (t) => new Date(t).toISOString().slice(0, 10);
export const diasEntre = (a, b) => Math.round((dia(b) - dia(a)) / DIA);
export const somaDias = (data, n) => iso(dia(data) + n * DIA);
// Mesmo dia N meses depois; 31/01 + 1 mês = 28 ou 29/02.
export function somaMeses(data, n) {
  const [a, m, d] = data.split('-').map(Number), ult = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  return iso(Date.UTC(a, m - 1 + n, Math.min(d, ult), 12));
}

// Leituras do hodômetro de um carro, em ordem de data: abastecimentos, despesas, jornadas e corridas particulares.
export function leituras(vId, { abastecimentos = [], despesas = [], jornadas = [], corridas = [] }) {
  const l = [], poe = (data, km) => { if (data && num(km) > 0) l.push({ data, km: num(km) }); };
  const meu = (x) => x.veiculo_id === vId;
  [...abastecimentos, ...despesas].filter(meu).forEach((x) => poe(x.data, x.odometro));
  jornadas.filter(meu).forEach((x) => { const loc = (t) => (t ? new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) : null); poe(loc(x.inicio), x.km_inicio); poe(loc(x.fim), x.km_fim); });
  corridas.filter(meu).forEach((x) => { poe(x.data, x.km_inicio); poe(x.data, x.km_fim); });
  return l.sort((a, b) => a.data.localeCompare(b.data) || a.km - b.km);
}
// Km por dia nos últimos 90 dias (ou em todo o histórico, se faltar leitura), o último km lido e o estimado para hoje.
export function ritmo(ls, hoje, janela = 90) {
  if (!ls.length) return { km: null, porDia: null, hoje: null, data: null };
  const topo = ls.reduce((m, x) => (x.km > m.km || (x.km === m.km && x.data > m.data) ? x : m));
  const taxa = (l) => { const a = l[0], d = a && diasEntre(a.data, topo.data); return d >= 14 && topo.km > a.km ? (topo.km - a.km) / d : null; };
  const lim = somaDias(topo.data, -janela), porDia = taxa(ls.filter((x) => x.data >= lim)) ?? taxa(ls);
  const passou = Math.max(0, diasEntre(topo.data, hoje));
  return { km: topo.km, data: topo.data, porDia, hoje: Math.round(topo.km + (porDia || 0) * passou) };
}

// Registros de serviço = despesas de manutenção + o que o botão "Feito" anotou (itens, peças, garantia), guardado com o id da despesa.
// As outras parcelas de um serviço (contas pagas da oficina) não são serviços novos.
export function historico(vId, despesas, servicos, contas = []) {
  const extra = new Map(servicos.map((s) => [s.id, s])), parcela = new Set(contas.filter((c) => c.tipo === 'Oficina').map((c) => c.despesa_id).filter(Boolean));
  return despesas.filter((d) => d.veiculo_id === vId && !parcela.has(d.id) && (extra.has(d.id) || TIPOS_SERVICO.includes(d.tipo)))
    .map((d) => ({ ...d, extra: extra.get(d.id) || null, km: num(d.odometro) }))
    .sort((a, b) => b.data.localeCompare(a.data) || (b.km || 0) - (a.km || 0));
}
// Última vez que o serviço foi feito: marcado em "Feito", ou uma troca de óleo antiga com km (parcela sem km não é troca nova), ou a informada no plano.
export function ultimaVez(item, hist) {
  const h = hist.filter((d) => d.extra?.itens?.includes(item.k) || (!d.extra && item.k === 'oleo' && d.tipo === 'Troca de óleo' && d.km));
  const l = h.map((d) => ({ data: d.data, km: d.km, despesa: d.id }));
  if (item.ult_data || num(item.ult_km)) l.push({ data: item.ult_data || null, km: num(item.ult_km) });
  return l.sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.km || 0) - (a.km || 0))[0] || null;
}
// Situação de um item do plano. Vale o limite (km ou meses) que chegar primeiro.
// estado: 'vencido' | 'proximo' | 'ok' | 'sem_intervalo' | 'sem_registro'
export function situacao(item, ult, r, hoje) {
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
export function plano(vId, itens, despesas, servicos, contas, r, hoje) {
  const h = historico(vId, despesas, servicos, contas);
  return itens.filter((i) => i.veiculo_id === vId).map((i) => situacao(i, ultimaVez(i, h), r, hoje))
    .sort((a, b) => ORDEM[a.estado] - ORDEM[b.estado] || (a.previsto || '9').localeCompare(b.previsto || '9') || a.item.nome.localeCompare(b.item.nome, 'pt-BR'));
}
const milhar = (n) => Math.abs(Math.round(n)).toLocaleString('pt-BR');
const br = (d) => d.split('-').reverse().join('/');
export function textoSituacao(s) {
  if (s.estado === 'sem_intervalo') return 'Defina o intervalo';
  if (s.estado === 'sem_registro') return 'Informe quando foi feito pela última vez';
  const p = [];
  if (s.faltaKm != null) p.push(s.faltaKm <= 0 ? `passou ${milhar(s.faltaKm)} km` : `faltam ${milhar(s.faltaKm)} km`);
  if (s.faltaDias != null) p.push(s.faltaDias < 0 ? `venceu em ${br(s.limData)}` : s.faltaDias === 0 ? 'vence hoje' : `limite ${br(s.limData)}`);
  if (s.estado !== 'vencido' && s.previsto && s.previsto !== s.limData) p.push(`por volta de ${br(s.previsto)}`);
  return p.join(' · ') || `aos ${milhar(s.limKm)} km`;
}
// Mensagem de WhatsApp para a oficina: só o carro, o km e o que está vencido ou perto. Nada de valores.
export function textoMecanico(carro, km, lista) {
  const l = lista.filter((s) => s.estado === 'vencido' || s.estado === 'proximo');
  if (!l.length) return null;
  const linha = (s) => `• ${s.item.nome}${s.estado === 'vencido' ? ' (vencido)' : ''}` + ([s.limKm ? `${milhar(s.limKm)} km` : '', s.limData ? br(s.limData) : ''].filter(Boolean).map((x, i) => (i ? ' ou ' : ': ') + x).join(''));
  return `Serviços do ${carro}${km ? `, hoje com cerca de ${milhar(km)} km` : ''}:\n\n${l.map(linha).join('\n')}\n\nPode me passar um orçamento?`;
}

// ---------- contas do carro ----------
export const TIPOS_CONTA = ['IPVA', 'Licenciamento', 'Seguro', 'Multa', 'Parcela do carro', 'Oficina', 'Outro'];
// Tipo da despesa criada quando a conta é paga.
export const DESPESA_DA_CONTA = { IPVA: 'IPVA / licenciamento', Licenciamento: 'IPVA / licenciamento', Seguro: 'Seguro', Multa: 'Multa', 'Parcela do carro': 'Parcela', Oficina: 'Manutenção', Outro: 'Outro' };
export function situacaoConta(c, hoje) {
  if (c.pago_em) return { estado: 'pago', dias: null, texto: `Paga em ${br(c.pago_em)}` };
  const d = diasEntre(hoje, c.vencimento);
  return { dias: d, estado: d < 0 ? 'vencido' : d <= FOLGA_DIAS ? 'proximo' : 'ok',
    texto: d < 0 ? `Venceu em ${br(c.vencimento)}` : d === 0 ? 'Vence hoje' : `Vence em ${br(c.vencimento)}${d <= FOLGA_DIAS ? ` (${d} ${d === 1 ? 'dia' : 'dias'})` : ''}` };
}
// N parcelas iguais, uma por mês, a partir do primeiro vencimento.
export const parcelas = (conta, n, grupo, de = 1) => Array.from({ length: Math.max(1, n - de + 1) }, (_, i) => ({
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
export function custoPeriodo(de, ate, custos, contas, fixos, hoje) {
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
export const resumoServico = (h) => [h.km ? milhar(h.km) + ' km' : '', h.local, reais(num(h.extra?.total) ?? num(h.valor))].filter(Boolean).join(' · ');

// ---------- avisos no celular ----------
// O que merece aviso hoje. enviados: { id: marca } do último envio. Cada marca avisa uma vez: perto (30 dias ou 1.000 km),
// 7 dias, véspera ou dia, vencido e, daí em diante, uma vez por semana.
export function avisosDoDia(planos, contas, enviados, hoje) {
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
export function textoAviso(novos) {
  if (!novos.length) return null;
  if (novos.length === 1) return { titulo: novos[0].nome, corpo: novos[0].texto };
  return { titulo: `${novos.length} avisos do carro`, corpo: novos.slice(0, 4).map((n) => `${n.nome}: ${n.texto}`).join('\n') + (novos.length > 4 ? `\ne mais ${novos.length - 4}` : '') };
}
