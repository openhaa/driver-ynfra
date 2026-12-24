// Regras puras (sem tela, sem banco): contas de abastecimento, consumo e resumos.
export const COMBUSTIVEIS = ['Gasolina comum', 'Gasolina aditivada', 'Etanol', 'GNV', 'Diesel'];
export const TIPOS_DESPESA = ['Troca de óleo', 'Manutenção', 'Pneus', 'Freios', 'Lavagem', 'Estacionamento', 'Pedágio', 'Alimentação', 'Multa', 'Seguro', 'IPVA / licenciamento', 'Parcela', 'Outro'];
export const ALIMENTACAO = ['Comida', 'Bebida'];
export const TIPOS_COMIDA = ['Refeição', 'Lanche', 'Salgado', 'Doce', 'Fruta', 'Outro'];
export const TIPOS_BEBIDA = ['Água', 'Café', 'Refrigerante', 'Suco', 'Energético', 'Isotônico', 'Chá', 'Outro'];
// Unidade do item: 'un' (contado), 'kg' (peso) ou 'L' (volume).
export const UNIDADES = ['un', 'kg', 'L'];
export const unidadeItem = (u) => UNIDADES.find((x) => x.toLowerCase() === String(u || '').trim().toLowerCase()) || 'un';
// Quantidade válida para a unidade: inteira (mínimo 1) em 'un'; até 3 casas em kg e L (null se vazia).
// Não usa num(): lá "0.206" vira 206, porque o ponto conta como milhar.
export function qtdItem(q, un) {
  const n = typeof q === 'number' ? q : parseFloat(String(q ?? '').trim().replace(',', '.'));
  if (unidadeItem(un) === 'un') return Math.max(1, Math.round(n) || 1);
  return n > 0 ? Math.round(n * 1000) / 1000 : null;
}
// "2× Salgado", "Refrigerante" (1 un), "0,206 kg Doce". Peso não informado: só o tipo.
export function textoItem(q, un, tipo) {
  const u = unidadeItem(un), n = qtdItem(q, u);
  if (u === 'un') return n > 1 ? `${n}× ${tipo}` : tipo;
  return n ? `${n.toLocaleString('pt-BR', { maximumFractionDigits: 3, useGrouping: false })} ${u} ${tipo}` : tipo;
}
// Caminho de volta: descrição → [{ q, un, tipo, texto }]. A vírgula decimal ("0,206") não separa itens.
export function leItens(descricao) {
  return String(descricao || '').split(/,(?!\d)/).map((z) => z.trim()).filter(Boolean).map((texto) => {
    const c = texto.match(/^(\d+)\s*[×x]\s*(.+)$/i); if (c) return { q: +c[1], un: 'un', tipo: c[2].trim(), texto };
    const p = texto.match(/^(\d+(?:[.,]\d+)?)\s*(kg|l)\s+(.+)$/i);
    if (p) { const un = unidadeItem(p[2]); return { q: qtdItem(p[1], un), un, tipo: p[3].trim(), texto }; }
    return { q: 1, un: 'un', tipo: texto, texto };
  });
}
// Soma os itens da nota por categoria (Comida/Bebida) e junta os tipos: {Comida: {valor, tipos:[...]}, ...}.
export function agrupaAlimentos(itens, total) {
  const g = {};
  for (const i of itens) {
    const c = i.categoria === 'Bebida' ? 'Bebida' : 'Comida';
    const x = (g[c] ||= { valor: 0, tipos: [], qtd: {} });
    x.valor += num(i.valor) || 0;
    const t = i.tipo && i.tipo !== 'Outro' ? i.tipo : null;
    // Unidades diferentes não se somam: 2 doces e 0,206 kg de doce ficam separados.
    const un = unidadeItem(i.unidade);
    if (t) { const k = un + ' ' + t; (x.qtd[k] ||= { q: 0, un, t }).q += qtdItem(i.quantidade, un) || 0; }
  }
  // "2× Salgado, Refrigerante, 0,206 kg Doce": em unidades, a quantidade aparece quando passa de 1.
  for (const x of Object.values(g)) x.tipos = Object.values(x.qtd).map(({ q, un, t }) => textoItem(q, un, t));
  // Diferença entre o total da nota e a soma dos itens (desconto, taxa) fica na categoria maior.
  const soma = Object.values(g).reduce((s, x) => s + x.valor, 0), t = num(total);
  if (t != null && soma > 0 && Math.abs(t - soma) >= 0.01) { const maior = Object.values(g).sort((a, b) => b.valor - a.valor)[0]; maior.valor += t - soma; }
  for (const x of Object.values(g)) x.valor = r2(x.valor);
  return g;
}
export const APPS = ['99', 'Particular', 'Uber', 'Lalamove', 'iFood'];
export const PAGAMENTOS = ['Pix', 'Dinheiro', 'Cartão', 'Pelo app', 'Crédito + Dinheiro'];
export const ELETRICO = 'Elétrico';
export const MOTORES = ['Flex', 'Gasolina', 'Diesel', 'Híbrido', 'Híbrido plug-in', 'Elétrico'];
export const recarrega = (motor) => motor === 'Híbrido plug-in' || motor === 'Elétrico';  // tem tomada
export const ehEletrico = (combustivel) => combustivel === ELETRICO;
// Agrupa nomes parecidos: "Gas. Aditivada" e "Gasolina comum" contam como gasolina.
export const tipoComb = (c) => {
  const t = String(c || '').toLowerCase();
  if (t.startsWith('el')) return 'eletrico';
  if (/etanol|[áa]lcool/.test(t)) return 'etanol';
  if (t.startsWith('gas')) return 'gasolina';
  return t || null;
};
export const unidadeConsumo = (c) => (ehEletrico(c) ? 'km/kWh' : 'km/L');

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
// Recargas (Elétrico) formam uma conta separada: km/kWh, da última carga completa até a próxima.
// Retorna um mapa id -> {km, litros, kml, tipo} para os abastecimentos que fecham um trecho.
// "tipo" é o combustível do trecho (etanol, gasolina...) ou null quando houve mistura.
export function consumos(abastecimentos) {
  const por = {};
  const lista = [...abastecimentos].filter((a) => a.odometro != null)
    .sort((a, b) => (a.odometro - b.odometro) || String(a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
  const grupos = {};
  for (const a of lista) (grupos[(a.veiculo_id || '-') + (ehEletrico(a.combustivel) ? ':e' : ':c')] ||= []).push(a);
  for (const vs of Object.values(grupos)) {
    let ini = null, litros = 0, tipos = new Set();
    for (const a of vs) {
      if (ini == null) { if (a.tanque_cheio) { ini = a; litros = 0; tipos = new Set(); } continue; }
      litros += num(a.litros) || 0; tipos.add(tipoComb(a.combustivel));
      if (a.tanque_cheio) {
        const km = a.odometro - ini.odometro;
        if (km > 0 && litros > 0) por[a.id] = { km, litros: r2(litros), kml: r2(km / litros), tipo: tipos.size === 1 ? [...tipos][0] : null };
        ini = a; litros = 0; tipos = new Set();
      }
    }
  }
  return por;
}

// Rendimento médio (km/L) de etanol e gasolina de um veículo, a partir dos trechos de tanque cheio.
// Usa os últimos "dias" quando há pelo menos 2 trechos; senão, todo o histórico.
export function rendimentos(abastecimentos, veiculoId, hoje, dias = 180) {
  const cons = consumos(abastecimentos);
  const lim = new Date(new Date(hoje + 'T12:00').getTime() - dias * 864e5).toISOString().slice(0, 10);
  const segs = {};
  for (const a of abastecimentos) {
    const c = cons[a.id];
    if (!c || !c.tipo || (veiculoId && a.veiculo_id !== veiculoId)) continue;
    if (c.kml < 2 || c.kml > 25) continue;  // descarta lançamento errado
    (segs[c.tipo] ||= []).push({ ...c, data: a.data });
  }
  const out = {};
  for (const [tipo, l] of Object.entries(segs)) {
    const recentes = l.filter((s) => s.data >= lim);
    const usa = recentes.length >= 2 ? recentes : l;
    const km = usa.reduce((s, x) => s + x.km, 0), lt = usa.reduce((s, x) => s + x.litros, 0);
    out[tipo] = { kml: r2(km / lt), trechos: usa.length, recente: usa === recentes };
  }
  return out;
}

// Último preço por litro pago de cada tipo (etanol, gasolina) nos últimos "dias".
export function ultimosPrecos(abastecimentos, hoje, dias = 30) {
  const lim = new Date(new Date(hoje + 'T12:00').getTime() - dias * 864e5).toISOString().slice(0, 10);
  const out = {};
  const ord = [...abastecimentos].sort((a, b) => String(b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')));
  for (const a of ord) {
    const t = tipoComb(a.combustivel); const p = num(a.preco_litro);
    if (!p || a.data < lim || out[t]) continue;
    out[t] = { preco: p, data: a.data };
  }
  return out;
}

// Qual compensa: compara o custo por km (preço ÷ km/L) de etanol e gasolina.
// Sem consumo próprio de um dos dois, usa a regra de que o etanol rende cerca de 70% da gasolina.
export function indicarCombustivel(precoEtanol, precoGasolina, rend = {}) {
  const pe = num(precoEtanol), pg = num(precoGasolina);
  if (!pe || !pg) return null;
  let ke = rend.etanol?.kml, kg = rend.gasolina?.kml, base = 'seu consumo';
  if (ke && !kg) { kg = r2(ke / 0.7); base = 'seu consumo de etanol e a regra dos 70%'; }
  else if (kg && !ke) { ke = r2(kg * 0.7); base = 'seu consumo de gasolina e a regra dos 70%'; }
  else if (!ke && !kg) { ke = 0.7; kg = 1; base = 'regra dos 70%'; }
  const ce = pe / ke, cg = pg / kg;
  const melhor = ce <= cg ? 'etanol' : 'gasolina';
  return {
    melhor, base, proprio: base === 'seu consumo',
    kml: { etanol: ke, gasolina: kg }, custoKm: base === 'regra dos 70%' ? null : { etanol: r3(ce), gasolina: r3(cg) },
    economia: Math.round((1 - Math.min(ce, cg) / Math.max(ce, cg)) * 100),
    limite: r2(ke / kg),  // etanol compensa até esta fração do preço da gasolina
  };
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

const minHora = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const horaMin = (n) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
// Início, fim e minutos de uma corrida: com dois deles, calcula o terceiro (fim menor que início = passou da meia-noite).
// Só com os minutos, considera que a corrida terminou "agora" (se informado e couber no dia).
export function completaTempo({ inicio, fim, minutos }, agora = null) {
  let i = inicio || null, f = fim || null, m = num(minutos);
  if (m != null) m = Math.round(m);
  if (i && f) m = (minHora(f) - minHora(i) + 1440) % 1440;
  else if (i && m != null) f = somaHora(i, m);
  else if (f && m != null) i = horaMin((((minHora(f) - m) % 1440) + 1440) % 1440);
  else if (m != null && agora && m <= minHora(agora)) { f = agora; i = horaMin(minHora(agora) - m); }
  return { inicio: i, fim: f, minutos: m };
}
// Km rodados entre duas leituras do hodômetro (null se faltar uma ou se o fim for menor que o início).
export function kmRodados(kmInicio, kmFim) {
  const a = num(kmInicio), b = num(kmFim);
  return a == null || b == null || b < a ? null : Math.round((b - a) * 10) / 10;
}

// Resumo de um mês: ganhos das corridas lançadas aqui, gastos com combustível e despesas (com o pedágio das corridas).
export function resumoMes(mes, { corridas = [], abastecimentos = [], despesas = [] }) {
  const doMes = (x) => mesDe(x.data) === mes;
  const c = corridas.filter(doMes), a = abastecimentos.filter(doMes), d = despesas.filter(doMes);
  const soma = (l, f) => r2(l.reduce((s, x) => s + (num(f(x)) || 0), 0));
  return {
    corridas: c.length,
    ganhos: soma(c, (x) => (num(x.valor) || 0) + (num(x.gorjeta) || 0)),
    km_corridas: soma(c, (x) => x.km),
    combustivel: soma(a, (x) => x.valor),
    litros: soma(a.filter((x) => !ehEletrico(x.combustivel)), (x) => x.litros),
    kwh: soma(a.filter((x) => ehEletrico(x.combustivel)), (x) => x.litros),
    abastecimentos: a.length,
    despesas: r2(soma(d, (x) => x.valor) + soma(c, (x) => x.pedagio)),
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

// Postos cadastrados perto de um ponto, do mais perto ao mais longe.
export function postosPerto(postos, lat, lng, raio = 400) {
  return postos.filter((p) => p.lat != null && p.lng != null)
    .map((p) => ({ nome: p.nome, id: p.id, distancia: distanciaM(lat, lng, Number(p.lat), Number(p.lng)), cadastrado: true }))
    .filter((p) => p.distancia <= raio).sort((a, b) => a.distancia - b.distancia);
}

// Postos que só existem no histórico (nome digitado), com a posição média quando houver.
export function postosDoHistorico(abastecimentos, postos = []) {
  const ja = new Set(postos.map((p) => p.nome.toLowerCase()));
  const m = {};
  for (const a of abastecimentos) {
    const n = (a.posto || '').trim(); if (!n || ja.has(n.toLowerCase()) || ehEletrico(a.combustivel)) continue;
    const k = n.toLowerCase(); const x = (m[k] ||= { nome: n, vezes: 0, lat: 0, lng: 0, pontos: 0, ultima: '' });
    x.vezes++; if (a.data > x.ultima) x.ultima = a.data;
    if (a.lat != null && a.lng != null && (a.precisao == null || a.precisao <= 150)) { x.lat += Number(a.lat); x.lng += Number(a.lng); x.pontos++; }
  }
  return Object.values(m).map((x) => ({ nome: x.nome, vezes: x.vezes, ultima: x.ultima, lat: x.pontos ? +(x.lat / x.pontos).toFixed(6) : null, lng: x.pontos ? +(x.lng / x.pontos).toFixed(6) : null }))
    .sort((a, b) => b.ultima.localeCompare(a.ultima));
}

// Lista de lugares do Nominatim (busca "[fuel]") no mesmo formato.
export function postosNominatim(json, lat, lng) {
  return (Array.isArray(json) ? json : []).map((e) => ({ nome: (e.name || '').trim(), distancia: distanciaM(lat, lng, Number(e.lat), Number(e.lon)) }))
    .filter((p) => p.nome).sort((a, b) => a.distancia - b.distancia);
}

// Postos que a pessoa já usou (histórico do Drivvo incluído) e os cadastrados, dos mais usados aos menos.
export function postosFrequentes(abastecimentos, postos = [], n = 8) {
  const m = {};
  for (const a of abastecimentos) {
    const nome = (a.posto || '').trim(); if (!nome || ehEletrico(a.combustivel)) continue;
    const x = (m[nome.toLowerCase()] ||= { nome, vezes: 0, ultima: '' });
    x.vezes++; if ((a.data || '') > x.ultima) x.ultima = a.data;
  }
  for (const p of postos) m[p.nome.toLowerCase()] ||= { nome: p.nome, vezes: 0, ultima: '' };
  return Object.values(m).sort((a, b) => b.vezes - a.vezes || b.ultima.localeCompare(a.ultima)).slice(0, n);
}

// Liga o nome de um posto no mapa a um nome que a pessoa já usa ("Auto Posto Tigre" -> "Auto Posto Tigre De Itu").
const COMUNS = new Set(['posto', 'postos', 'auto', 'ltda', 'comercio', 'derivados', 'petroleo', 'combustiveis', 'combustivel', 'servicos', 'rede', 'eireli', 'sem', 'nome', 'brasil', 'distribuidora', 'abastecimento']);
const palavras = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !COMUNS.has(w));
export function postoParecido(nome, conhecidos) {
  const ws = new Set(palavras(nome)); if (!ws.size) return null;
  let melhor = null, pontos = 0;
  for (const k of conhecidos) {
    const c = palavras(k).filter((w) => ws.has(w)).length;
    if (c > pontos) { melhor = k; pontos = c; }
  }
  return melhor;
}

// Junta listas de postos sem repetir nomes (a primeira lista tem prioridade).
export function juntaPostos(...listas) {
  const vistos = new Set(), out = [];
  for (const l of listas) for (const p of l || []) {
    const k = p.nome.toLowerCase(); if (vistos.has(k)) continue; vistos.add(k); out.push(p);
  }
  return out;
}

// Endereço curto a partir do "address" do Nominatim (reverse).
export function enderecoCurto(a = {}) {
  const rua = [a.road || a.pedestrian || a.highway, a.house_number].filter(Boolean).join(', ');
  return [rua, a.suburb || a.neighbourhood, a.city || a.town || a.village, a.state_code || a.state].filter(Boolean).join(' · ');
}

// Dados de um CNPJ (BrasilAPI ou CNPJ.ws) no formato do cadastro de postos.
export function postoDoCnpj(j) {
  if (!j) return null;
  const e = j.estabelecimento || j;
  const rua = [[e.descricao_tipo_de_logradouro || e.tipo_logradouro, e.logradouro].filter(Boolean).join(' '), e.numero].filter(Boolean).join(', ');
  const cidade = typeof e.cidade === 'object' ? e.cidade?.nome : (e.municipio || e.cidade);
  const uf = typeof e.estado === 'object' ? e.estado?.sigla : (e.uf || e.estado);
  return {
    cnpj: String(e.cnpj || j.cnpj || '').replace(/\D/g, '') || null,
    razao_social: j.razao_social || null,
    nome_fantasia: e.nome_fantasia || j.nome_fantasia || null,
    endereco: [rua, e.bairro, [cidade, uf].filter(Boolean).join('/')].filter(Boolean).join(' · ') || null,
  };
}
export const soDigitos = (s) => String(s || '').replace(/\D/g, '');
export const formataCnpj = (s) => { const d = soDigitos(s); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : s || ''; };

// Converte a resposta do OpenStreetMap (Overpass) em lista de postos, do mais perto ao mais longe.
export function postosOsm(json, lat, lng) {
  const vistos = new Set(), lista = [];
  for (const el of json?.elements || []) {
    const t = el.tags || {};
    const p = el.lat != null ? el : el.center; if (!p) continue;
    const marca = t.brand && t.name && !t.name.toLowerCase().includes(t.brand.toLowerCase()) ? ` (${t.brand})` : '';
    // Muitos postos no mapa não têm nome: mostra pela rua para não sumirem da lista.
    const nome = (t.name || t.brand || t.operator || '').trim() || ('Posto sem nome' + (t['addr:street'] ? ' · ' + t['addr:street'] : ''));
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

// ---------- jornada de trabalho ----------
// Tempo trabalhado em ms: do início até o fim (ou agora), menos as pausas.
export function tempoJornada(j, agora = Date.now()) {
  const t = (x) => (x ? new Date(x).getTime() : agora);
  const fim = t(j.fim);
  const pausa = (j.pausas || []).reduce((s, p) => s + Math.max(0, Math.min(t(p.fim), fim) - t(p.ini)), 0);
  return Math.max(0, fim - t(j.inicio) - pausa);
}
export const emPausa = (j) => { const u = (j.pausas || []).at(-1); return !!(u && !u.fim) && !j.fim; };
export function cronometro(ms) {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export function duracaoCurta(ms) {
  const m = Math.round(ms / 60000), h = Math.floor(m / 60);
  return h ? `${h}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
}
// ISO -> "AAAA-MM-DDTHH:MM" no horário local (para <input type="datetime-local">) e o contrário.
export const paraLocal = (iso) => { const d = new Date(iso); return hojeLocal(d) + 'T' + horaLocal(d); };
export const deLocal = (v) => (v ? new Date(v).toISOString() : null);

// ---------- coleta pedida pelo botão da tela inicial ----------
// c = { status: 'pedida'|'coletando'|'pronta'|'erro', pedido_em, terminado_em, resumo }
export const COLETA_ESPERA_MIN = 15;
// Com a extensão, só espera quem já está coletando: um pedido feito no iPhone que ninguém atendeu não trava o PC.
export function coletaAtiva(c, agora = Date.now(), comExtensao = false) {
  return !!c && (comExtensao ? ['coletando'] : ['pedida', 'coletando']).includes(c.status) && agora - Date.parse(c.pedido_em) < COLETA_ESPERA_MIN * 60000;
}
// Pedido feito em outro aparelho que o Chrome do PC, com a extensão, deve atender.
export const pedidoAberto = (c, agora = Date.now()) => c?.status === 'pedida' && coletaAtiva(c, agora);
export function textoColeta(c, agora = Date.now()) {
  if (!c) return 'Uber e prints da 99 (precisa do PC ligado)';
  if (coletaAtiva(c, agora)) return c.status === 'coletando' ? 'Coletando agora…' : 'Pedido enviado, esperando o PC…';
  if (['pedida', 'coletando'].includes(c.status)) return 'Sem resposta. Confira se o PC está ligado com o dryver aberto no Chrome e toque de novo.';
  const d = new Date(c.terminado_em || c.pedido_em);
  const quando = d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ' às');
  return c.status === 'erro' ? `Não deu certo: ${c.resumo || 'erro na coleta.'}` : `${c.resumo || 'Tudo em dia.'} (${quando})`;
}
