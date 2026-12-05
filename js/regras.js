// Regras puras (sem tela, sem banco): contas de abastecimento, consumo e resumos.
export const COMBUSTIVEIS = ['Gasolina comum', 'Gasolina aditivada', 'Etanol', 'GNV', 'Diesel'];
export const TIPOS_DESPESA = ['Troca de óleo', 'Manutenção', 'Pneus', 'Freios', 'Lavagem', 'Estacionamento', 'Pedágio', 'Multa', 'Seguro', 'IPVA / licenciamento', 'Parcela', 'Outro'];
export const APPS = ['99', 'Particular', 'Uber', 'Lalamove'];
export const PAGAMENTOS = ['Pix', 'Dinheiro', 'Cartão', 'Pelo app', 'Crédito + Dinheiro'];

const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
export const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

// Completa preço/litro, litros e total a partir de quaisquer dois deles.
export function completaAbastecimento({ preco_litro, litros, valor }) {
  let p = num(preco_litro), l = num(litros), v = num(valor);
  if (v == null && p != null && l != null) v = r2(p * l);
  else if (l == null && p && v != null) l = r3(v / p);
  else if (p == null && l && v != null) p = r3(v / l);
  return { preco_litro: p, litros: l, valor: v };
}

// km/L: do último tanque cheio até o próximo tanque cheio, somando os litros dos abastecimentos no meio.
// Retorna um mapa id -> {km, litros, kml} para os abastecimentos com tanque cheio que fecham um trecho.
export function consumos(abastecimentos) {
  const por = {};
  const lista = [...abastecimentos].filter((a) => a.odometro != null)
    .sort((a, b) => (a.odometro - b.odometro) || String(a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
  const porVeiculo = {};
  for (const a of lista) (porVeiculo[a.veiculo_id || '-'] ||= []).push(a);
  for (const vs of Object.values(porVeiculo)) {
    let ini = null, litros = 0;
    for (const a of vs) {
      if (ini == null) { if (a.tanque_cheio) { ini = a; litros = 0; } continue; }
      litros += num(a.litros) || 0;
      if (a.tanque_cheio) {
        const km = a.odometro - ini.odometro;
        if (km > 0 && litros > 0) por[a.id] = { km, litros: r2(litros), kml: r2(km / litros) };
        ini = a; litros = 0;
      }
    }
  }
  return por;
}

export const hojeLocal = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
export const horaLocal = (d = new Date()) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
export const mesDe = (data) => String(data || '').slice(0, 7);
export function somaHora(hhmm, minutos) {
  if (!hhmm || minutos == null) return null;
  const [h, m] = hhmm.split(':').map(Number); const t = (h * 60 + m + Math.round(minutos)) % 1440;
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}

// Resumo de um mês: ganhos das corridas lançadas aqui, gastos com combustível e despesas.
export function resumoMes(mes, { corridas = [], abastecimentos = [], despesas = [] }) {
  const doMes = (x) => mesDe(x.data) === mes;
  const c = corridas.filter(doMes), a = abastecimentos.filter(doMes), d = despesas.filter(doMes);
  const soma = (l, f) => r2(l.reduce((s, x) => s + (num(f(x)) || 0), 0));
  return {
    corridas: c.length,
    ganhos: soma(c, (x) => (num(x.valor) || 0) + (num(x.gorjeta) || 0)),
    km_corridas: soma(c, (x) => x.km),
    combustivel: soma(a, (x) => x.valor),
    litros: soma(a, (x) => x.litros),
    abastecimentos: a.length,
    despesas: soma(d, (x) => x.valor),
  };
}

// Último odômetro conhecido de um veículo (para sugerir no próximo abastecimento).
export function ultimoOdometro(veiculoId, abastecimentos = [], despesas = []) {
  const ks = [...abastecimentos, ...despesas].filter((x) => (!veiculoId || x.veiculo_id === veiculoId) && x.odometro != null).map((x) => Number(x.odometro));
  return ks.length ? Math.max(...ks) : null;
}

export const reais = (v) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dec = (v, c = 2) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });

// Distância em metros entre dois pontos (fórmula de haversine).
export function distanciaM(lat1, lng1, lat2, lng2) {
  const rad = (g) => g * Math.PI / 180, R = 6371000;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

// Posto já usado antes perto deste ponto (abastecimentos com lat/lng e nome do posto).
export function postoConhecido(abastecimentos, lat, lng, raio = 250) {
  let melhor = null;
  for (const a of abastecimentos) {
    if (a.lat == null || a.lng == null || !a.posto) continue;
    const d = distanciaM(lat, lng, Number(a.lat), Number(a.lng));
    if (d <= raio && (!melhor || d < melhor.distancia)) melhor = { nome: a.posto, distancia: d };
  }
  return melhor;
}

// Converte a resposta do OpenStreetMap (Overpass) em lista de postos, do mais perto ao mais longe.
export function postosOsm(json, lat, lng) {
  const vistos = new Set(), lista = [];
  for (const el of json?.elements || []) {
    const t = el.tags || {};
    const p = el.lat != null ? el : el.center; if (!p) continue;
    const marca = t.brand && t.name && !t.name.toLowerCase().includes(t.brand.toLowerCase()) ? ` (${t.brand})` : '';
    const nome = (t.name || t.brand || t.operator || '').trim(); if (!nome) continue;
    const completo = nome + marca;
    if (vistos.has(completo.toLowerCase())) continue; vistos.add(completo.toLowerCase());
    lista.push({ nome: completo, distancia: distanciaM(lat, lng, p.lat, p.lon) });
  }
  return lista.sort((a, b) => a.distancia - b.distancia);
}

// Digitação estilo Nubank: só dígitos, os últimos (casas) ficam depois da vírgula.
// "1" -> "0,01"; "1234" -> "12,34"; "123456" -> "1.234,56".
export function mascaraValor(texto, casas = 2) {
  const d = String(texto ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (!d) return '';
  const n = Number(d) / 10 ** casas;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}
