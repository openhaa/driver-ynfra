// Calculadora de corrida particular: contas puras (sem tela e sem banco).
// O custo por km é o mesmo do card "Custo do km" do painel (função custoDe em painel/conteudo.html).
// Mudou a regra lá, mude aqui também.
import { num, tipoComb, ehEletrico } from './regras.js';

const r2 = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);
const soma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const MANUT = ['Troca de óleo', 'Revisão', 'Pneus', 'Freios', 'Alinhamento e balanceamento', 'Peças'];
const SERVICOS = ['Troca de óleo', 'Manutenção', 'Pneus', 'Freios', 'Revisão'];
// Lucro escolhido conforme o cliente: as mesmas faixas (% mínima) do semáforo do painel, ou as que foram salvas lá.
export const NIVEIS = [['excelente', 'Excelente', 'l_exc', 71], ['bom', 'Bom', 'l_boa', 61], ['medio', 'Médio', 'l_media', 46]];
export const faixasDeLucro = (semaforo = {}) => Object.fromEntries(NIVEIS.map(([k, , campo, padrao]) => [k, +semaforo[campo] > 0 && +semaforo[campo] < 100 ? +semaforo[campo] : padrao]));

// Maiores taxas achadas entre as maquininhas do Brasil, pesquisa de 21/12/2026 (tabelas normais, sem promoção).
// Débito: InfinitePay Elo/Amex. Crédito à vista: InfinitePay recebendo na hora. 2x a 11x: Ton até R$ 3 mil/mês
// (6x: PagBank Essencial). 12x: PagBank Essencial e Mercado Pago.
// Fontes: infinitepay.io/blog/maquininha-de-cartao-menor-taxa e imaquinetas.com.br/comparativos/melhor-maquininha-de-cartao
export const TAXAS = {
  data: '2026-12-21', avista: 0, debito: 2.58, credito: 5.99,
  parcelado: { 2: 9.86, 3: 11.24, 4: 12.59, 5: 13.92, 6: 15.27, 7: 16.5, 8: 17.76, 9: 18.99, 10: 20.19, 11: 20.39, 12: 22.59 },
};
export const taxaDe = (forma, parcelas = 2) => (forma === 'parcelado' ? TAXAS.parcelado[parcelas] : TAXAS[forma]) ?? 0;

// ---------- dados do painel ----------
// O bloco '#ext' é o que o próprio site coletou no computador. Quando o Claude já trouxe a mesma corrida, vale a dele.
export function semRepetir(blocos) {
  const ext = blocos.find((r) => r.id.endsWith('#ext')), l = blocos.filter((r) => r !== ext).flatMap((r) => r.dados?.rows || []);
  if (!ext) return l;
  const ja = new Set(l.map((x) => x.id));
  return l.concat((ext.dados?.rows || []).filter((x) => !ja.has(x.id)));
}
// Linhas de painel_dados (colecao, id, dados) no formato que as contas usam.
export function lePainel(linhas) {
  const arq = (ds) => semRepetir(linhas.filter((r) => r.colecao === 'arquivo' && r.id.split('#')[0] === ds)
    .sort((a, b) => (+a.id.split('#')[1] || 0) - (+b.id.split('#')[1] || 0)));
  const doc = (id) => linhas.find((r) => r.colecao === 'doc' && r.id === id)?.dados || {};
  return {
    abastecimentos: arq('abastecimentos'), despesas: arq('drivvo_despesas'), pedagios: arq('pedagios'), tempo: arq('tempo_online'), corridas: arq('corridas_arquivo'),
    gastos: doc('gastos'), semaforo: doc('semaforo'),
    carros: linhas.filter((r) => r.colecao === 'frota/veiculos').map((r) => r.dados?.nome).filter(Boolean),
  };
}
// "Versa Vermelho" no site é "Versa" no painel.
export function nomeNoPainel(nome, carros) {
  return carros.filter((n) => nome === n || String(nome).startsWith(n + ' ')).sort((a, b) => b.length - a.length)[0] || nome;
}

// Junta o arquivo do painel com o que foi lançado no site, sem repetir (mesmas regras do painel).
export function juntaDados(p, site) {
  const nomes = Object.fromEntries((site.veiculos || []).map((v) => [v.id, nomeNoPainel(v.nome, p.carros)]));
  const carro = (id) => nomes[id] || 'Versa';
  const odos = new Set(p.abastecimentos.map((a) => a.odometro).filter(Boolean));
  const abast = p.abastecimentos.map((a) => ({ ...a, desde: a.km_desde_anterior, arquivo: true })).concat((site.abastecimentos || [])
    .filter((a) => (p.abastecimentos.length ? a.fonte !== 'drivvo' : true) && !(a.odometro && odos.has(a.odometro)))
    .map((a) => ({ data: a.data, veiculo: carro(a.veiculo_id), combustivel: a.combustivel, valor: +a.valor || 0, litros: +a.litros || 0, odometro: +a.odometro || null })))
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (a.odometro || 0) - (b.odometro || 0)));
  const ult = {};
  for (const a of abast) {
    if (!a.odometro) continue;
    const u = ult[a.veiculo];
    if (!a.arquivo && u && a.odometro > u) a.desde = a.odometro - u;
    ult[a.veiculo] = Math.max(u || 0, a.odometro);
  }
  const ja = new Set(p.despesas.map((d) => d.data + '|' + (+d.valor).toFixed(2)));
  const despesas = p.despesas.concat((site.despesas || [])
    .filter((d) => (p.despesas.length ? d.fonte !== 'drivvo' : true) && !ja.has(d.data + '|' + (+d.valor).toFixed(2)))
    .map((d) => ({ data: d.data, veiculo: carro(d.veiculo_id), tipo: SERVICOS.includes(d.tipo) ? 'servico' : 'despesa', categoria: d.tipo, valor: +d.valor || 0 })));
  const noDia = {}, extra = [];
  for (const t of p.pedagios) { const k = t.data + '|' + t.veiculo; noDia[k] = (noDia[k] || 0) + (+t.valor || 0); }
  for (const c of site.corridas || []) {
    if (!(+c.pedagio > 0)) continue;
    const k = c.data + '|' + carro(c.veiculo_id), v = +c.pedagio;
    if ((noDia[k] || 0) >= v - 0.01) noDia[k] -= v; else extra.push({ data: c.data, veiculo: carro(c.veiculo_id), valor: v });
  }
  const j99 = new Set(p.corridas.filter((c) => c.app === '99').map((c) => c.data + '|' + c.inicio));
  const corridas = p.corridas.concat((site.corridas || []).filter((c) => c.data && c.inicio && !(c.app === '99' && j99.has(c.data + '|' + c.inicio))).map((c) => ({
    data: c.data, hora: +String(c.inicio).slice(0, 2), app: c.app, carro: carro(c.veiculo_id), km: +c.km || 0, duracao_min: +c.minutos || 0,
    recebido: (+c.valor || 0) + (+c.gorjeta || 0), pago_usuario: +c.pago_usuario || (+c.valor || 0) + (+c.gorjeta || 0) })));
  return { ...p, abastecimentos: abast, despesas, pedagios: p.pedagios.concat(extra), corridas };
}

// ---------- custo do carro ----------
// null quando o carro ainda não rodou o bastante (menos de 1.000 km entre abastecimentos) para ter custo próprio.
export function custoDoCarro(d, carro, hoje) {
  const a = d.abastecimentos.filter((r) => r.veiculo === carro && r.odometro > 0).sort((x, y) => x.odometro - y.odometro);
  if (a.length < 2) return null;
  const ini = a[0].data, fim = a.at(-1).data, km = a.at(-1).odometro - a[0].odometro;
  if (km < 1000) return null;
  const nd = Math.max(1, dias(ini, fim)), kmAno = km / nd * 365;
  const ck = a.filter((r) => r.desde > 0);
  const comb = soma(ck, (r) => r.valor) / soma(ck, (r) => r.desde);
  const kmHoje = km + Math.max(0, dias(fim, hoje)) * km / nd;
  const man = soma(d.despesas.filter((x) => x.veiculo === carro && x.data >= ini && (x.tipo === 'servico' || MANUT.includes(x.categoria))), (x) => x.valor) / kmHoje;
  const ped = soma(d.pedagios.filter((x) => x.veiculo === carro && x.data >= ini), (x) => x.valor) / kmHoje;
  const ipva = (+d.gastos.ipva_anual || 0) / kmAno, seguro = (+d.gastos.seguro_anual || 0) / kmAno;
  const t = d.tempo.filter((r) => r.data >= ini && r.data <= fim);
  const ch = soma(t, (r) => r.corrida_h), bh = soma(t, (r) => r.busca_h);
  const tr = d.corridas.filter((r) => r.carro === carro && r.data >= ini && r.data <= fim && r.km > 0 && r.duracao_min > 0);
  const min = soma(tr, (r) => r.duracao_min);
  // Combustível de agora: preço médio por km dos abastecimentos dos últimos 30 dias (3 ou mais, 500 km ou mais).
  const rec = ck.filter((r) => dias(r.data, hoje) <= 30), kmRec = soma(rec, (r) => r.desde);
  const combAgora = rec.length >= 3 && kmRec >= 500 ? soma(rec, (r) => r.valor) / kmRec : null;
  const total = comb + man + ped + ipva + seguro, aprov = ch + bh > 0 ? ch / (ch + bh) : null;
  return { carro, km, comb, combAgora, man, ped, ipva, seguro, total, aprov, velocidade: min ? soma(tr, (r) => r.km) / (min / 60) : null, porKmPassageiro: aprov ? r2(total / aprov) : r2(total) };
}

// ---------- trânsito pelo histórico ----------
const FAIXAS = [3, 8, 20, Infinity];
const faixa = (km) => FAIXAS.findIndex((f) => km < f);
const valida = (r) => r.km > 0.5 && r.duracao_min > 1 && r.km / (r.duracao_min / 60) < 120 && r.km / (r.duracao_min / 60) > 4;
export const ehFds = (data) => [0, 6].includes(new Date(data + 'T12:00').getDay());
// Quanto as corridas demoram a mais em cada hora, comparadas com as de mesmo tamanho feitas à noite (21h às 6h).
// Corridas curtas (cidade) e longas (8 km ou mais, com estrada) ficam separadas: a estrada sente menos o trânsito.
// Retorna {'util|18|curta': {f: 1.25, n: 114}, ...}. Hora com poucas corridas puxa para 1 (sem trânsito).
const porte = (km) => (km < 8 ? 'curta' : 'longa');
export function fatoresTransito(corridas) {
  const livre = FAIXAS.map(() => ({ km: 0, min: 0 })), boas = corridas.filter(valida);
  for (const r of boas) if (r.hora >= 21 || r.hora < 6) { const l = livre[faixa(r.km)]; l.km += r.km; l.min += r.duracao_min; }
  const g = {};
  for (const r of boas) {
    const l = livre[faixa(r.km)]; if (!l.km) continue;
    const x = (g[(ehFds(r.data) ? 'fds' : 'util') + '|' + r.hora + '|' + porte(r.km)] ||= { real: 0, livre: 0, n: 0 });
    x.real += r.duracao_min; x.livre += r.km * l.min / l.km; x.n++;
  }
  return Object.fromEntries(Object.entries(g).map(([k, x]) => [k, { n: x.n, f: Math.min(1.8, Math.max(1, (x.real / x.livre * x.n + 10) / (x.n + 10))) }]));
}
export const fatorDaHora = (fatores, data, hora, km) => fatores?.[(ehFds(data) ? 'fds' : 'util') + '|' + (+String(hora).slice(0, 2)) + '|' + porte(km)]?.f || 1;

// Quanto o passageiro costuma pagar na Uber/99 numa corrida de tamanho parecido (mediana por km, últimos 12 meses).
export function referenciaApps(corridas, km, hoje) {
  const l = corridas.filter((r) => ['Uber', '99'].includes(r.app) && valida(r) && r.km >= km * 0.7 && r.km <= km * 1.4 && dias(r.data, hoje) <= 365 && r.pago_usuario > 0)
    .map((r) => r.pago_usuario / r.km).sort((a, b) => a - b);
  return l.length >= 5 ? { valor: r2(l[Math.floor(l.length / 2)] * km), n: l.length } : null;
}

// ---------- adicionais ----------
// Valores sugeridos; os que forem salvos na calculadora ficam em painel_dados (doc "calculadora").
export const EXTRAS = [['mala', 'Mala grande'], ['pet', 'Pet'], ['cadeirinha', 'Cadeirinha'], ['pessoas', 'Mais de 3 passageiros']];
export const AJUSTES_PADRAO = { noite_pct: 30, noite_ini: '20:00', noite_fim: '06:00', minimo: 30, mala: 10, pet: 20, cadeirinha: 15, pessoas: 20 };
// Domingo de Páscoa (algoritmo de Meeus/Butcher).
function pascoa(a) {
  const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3);
  const h = (19 * b + c - e - g + 15) % 30, i = Math.floor(d / 4), k = d % 4, l = (32 + 2 * f + 2 * i - h - k) % 7, m = Math.floor((b + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(a, Math.floor(n / 31) - 1, (n % 31) + 1));
}
const FIXOS = { '01-01': 'Ano Novo', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '07-09': 'Revolução de 1932', '09-07': 'Independência', '10-12': 'N. Sra. Aparecida', '11-02': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-25': 'Natal' };
// Feriados nacionais e do estado de São Paulo (os da cidade a pessoa liga na tela).
export function feriado(data) {
  if (FIXOS[data.slice(5)]) return FIXOS[data.slice(5)];
  const d = Math.round((Date.parse(data) - pascoa(+data.slice(0, 4)).getTime()) / 864e5);
  return { '-47': 'Carnaval', '-2': 'Sexta-feira Santa', 60: 'Corpus Christi' }[d] || null;
}
// Motivo do adicional para a data e hora de saída (null = dia e hora comuns).
export function motivoAdicional(data, hora, aj = AJUSTES_PADRAO) {
  const f = feriado(data); if (f) return 'feriado: ' + f;
  if (new Date(data + 'T12:00').getDay() === 0) return 'domingo';
  const { noite_ini: i, noite_fim: z } = aj;
  return (i > z ? hora >= i || hora < z : hora >= i && hora < z) ? `noite (${i} às ${z})` : null;
}

// ---------- pedágios da rota ----------
// linha: [[lng, lat], ...] da rota inteira. Paga quem passa em cima do ponto, no rumo de quem é cobrado.
// folga: distância aceita em metros (a linha do OpenStreetMap passa pela própria cabine; a da TomTom, perto dela).
export function pedagiosDaRota(linha, praças, folga = 14) {
  if (!linha || linha.length < 2) return [];
  const M = 111320, achados = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of linha) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const perto = praças.filter(([lat, lng]) => lat > y0 - 0.001 && lat < y1 + 0.001 && lng > x0 - 0.001 && lng < x1 + 0.001);
  let andou = 0;
  for (let i = 1; i < linha.length; i++) {
    const [ax, ay] = linha[i - 1], [bx, by] = linha[i], cx = M * Math.cos(ay * Math.PI / 180);
    const dx = (bx - ax) * cx, dy = (by - ay) * M, d = Math.hypot(dx, dy);
    if (!d) continue;
    const rumo = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
    for (const [lat, lng, rumos, valor, nome, estimado, propria] of perto) {
      const px = (lng - ax) * cx, py = (lat - ay) * M, t = Math.min(1, Math.max(0, (px * dx + py * dy) / (d * d)));
      if (Math.hypot(px - t * dx, py - t * dy) > Math.max(folga, propria || 0)) continue;
      if (!rumos.some((r) => Math.abs((rumo - r + 540) % 360 - 180) <= 60)) continue;
      achados.push({ nome, valor, estimado: !!estimado, em: andou + t * d });
    }
    andou += d;
  }
  // Várias cabines da mesma praça contam uma vez. Na pista expressa da Dutra, vale só o maior pórtico.
  const saida = [];
  for (const a of achados.sort((p, q) => p.em - q.em)) {
    const j = saida.findLast((s) => s.nome === a.nome && a.em - s.em < (a.nome.startsWith('Dutra') ? 40000 : 3000));
    if (!j) saida.push({ ...a }); else if (a.valor > j.valor) Object.assign(j, { valor: a.valor, estimado: a.estimado });
  }
  return saida;
}

// ---------- preço ----------
// Preço = maior entre três contas (todas com o lucro escolhido) + pedágio pelo valor pago, depois a taxa da maquininha.
//  km:     todos os km (busca, corrida e volta vazia) × custo por km ÷ (1 − lucro)
//  tempo:  todas as horas (com espera) × valor da hora, que é o preço do km × sua velocidade média. Pesa com trânsito ou espera.
//  painel: o mínimo para a corrida sair na faixa escolhida no semáforo (conta só o km com passageiro e a sua média de km vazio)
export function calculaPreco({ km, minutos, kmBusca = 0, minBusca = 0, kmVolta = 0, minVolta = 0, espera = 0, pedagio = 0, taxa = 0, adicional = 0, precoMinimo = 0, extras = 0, custo, lucroAlvo = 71 }) {
  const m = lucroAlvo / 100;
  const combustivel = Math.max(custo.comb, custo.combAgora || 0);
  const custoKm = combustivel + custo.man + custo.ipva + custo.seguro;  // sem o pedágio médio: entra o desta corrida
  const kmTotal = km + kmBusca + kmVolta, minTotal = minutos + minBusca + minVolta + espera;
  const custoCarro = kmTotal * custoKm;
  const precoKm = custoKm / (1 - m), valorHora = precoKm * (custo.velocidade || 30);
  const contas = { km: kmTotal * precoKm, tempo: minTotal / 60 * valorHora, painel: km * custo.porKmPassageiro / (1 - m) };  // o pedágio entra inteiro, por cima
  let regra = Object.entries(contas).sort((a, b) => b[1] - a[1])[0][0];
  // Ordem: conta maior → adicional (noite, domingo, feriado) → valor mínimo → extras (mala, pet...) → pedágio.
  const valorAdicional = contas[regra] * adicional / 100;
  let corridaBase = contas[regra] + valorAdicional;
  if (corridaBase < precoMinimo) { corridaBase = precoMinimo; regra = 'minimo'; }
  const minimo = corridaBase + extras + pedagio;
  const comTaxa = (t) => Math.ceil(+(minimo / (1 - t / 100)).toFixed(2));  // real inteiro, para cima
  const preco = comTaxa(taxa), valorTaxa = r2(preco * taxa / 100), liquido = r2(preco - valorTaxa);
  const corrida = liquido - pedagio, lucro = corrida - custoCarro;
  return {
    preco, valorTaxa, liquido, pedagio, custoCarro: r2(custoCarro), custoKm, combustivel: r2(kmTotal * combustivel), lucro: r2(lucro), 
    // O menor entre o lucro desta corrida e o que o semáforo do painel vai mostrar.
    margem: corrida > 0 ? Math.min(lucro / corrida, 1 - km * custo.porKmPassageiro / liquido) : 0,
    lucroHora: minTotal ? r2(lucro / (minTotal / 60)) : null, kmTotal, minTotal, regra, contas, extras, valorAdicional: regra === 'minimo' ? 0 : r2(valorAdicional), valorHora: r2(valorHora),
    opcoes: { avista: comTaxa(0), debito: comTaxa(TAXAS.debito), credito: comTaxa(TAXAS.credito) },
  };
}
