import * as R from './regras.js';
import * as D from './dados.js';

const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const dlg = $('#dialogo');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const E = { usuario: null, veiculos: [], abastecimentos: [], despesas: [], corridas: [], aba: 'inicio', filtroTipo: 'tudo', filtroMes: R.mesDe(R.hojeLocal()) };

// ---------- ícones ----------
const ic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  inicio: ic('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  historico: ic('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'),
  ajustes: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
  bomba: ic('<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M6 8h6"/><path d="M14 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3"/>'),
  carro: ic('<path d="M5 17h14M3 13l2-6h14l2 6v4h-2"/><path d="M5 17H3v-4"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>'),
  pessoa: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  chave: ic('<path d="M14.7 6.3a4 4 0 1 0 3 3L21 6l-3-3-3.3 3.3z"/><path d="M9.5 14.5 3 21"/><path d="M6 18l2 2"/>'),
  mais: ic('<path d="M12 5v14M5 12h14"/>'),
  painel: ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  camera: ic('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  pino: ic('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
};
const ABAS = [['inicio', 'Início'], ['historico', 'Histórico'], ['ajustes', 'Ajustes']];
const PAINEL_URL = 'painel/';
const TIPOS = {
  abast: { tabela: 'abastecimentos', nome: 'Abastecimento', ic: I.bomba },
  corrida: { tabela: 'corridas', nome: 'Corrida', ic: I.carro },
  despesa: { tabela: 'despesas', nome: 'Despesa', ic: I.chave },
};

// ---------- utilidades ----------
let tAviso;
function aviso(msg, erro = false) {
  const a = $('#aviso'); a.textContent = msg; a.className = 'visivel' + (erro ? ' erro' : '');
  clearTimeout(tAviso); tAviso = setTimeout(() => { a.className = ''; }, erro ? 4500 : 2600);
}
function abrir(html, montar) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); montar?.(dlg); }
const fechar = () => dlg.open && dlg.close();
dlg.addEventListener('click', (e) => { if (e.target === dlg) fechar(); });
function confirmar(titulo, texto, rotulo = 'Confirmar') {
  return new Promise((ok) => {
    abrir(`<h2>${esc(titulo)}</h2><p class="mudo">${esc(texto)}</p>
      <div class="acoes"><button class="btn fantasma" data-r="0">Cancelar</button><button class="btn perigo" data-r="1">${esc(rotulo)}</button></div>`, (d) => {
      d.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { fechar(); ok(b.dataset.r === '1'); }; });
    });
  });
}
const dataCurta = (iso) => { const [a, m, d] = String(iso).split('-'); return `${d}/${m}`; };
const nomeDia = (iso) => new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
const nomeMes = (m) => new Date(m + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const veiculoNome = (id) => E.veiculos.find((v) => v.id === id)?.nome || '';
const veiculoPadrao = () => (E.veiculos.find((v) => v.ativo !== false) || {}).id || null;
const opcoes = (lista, sel) => lista.map((x) => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');
const chips = (nome, lista, sel) => `<div class="chips">${lista.map((x) => `<label><input type="radio" name="${nome}" value="${esc(x)}" ${x === sel ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div>`;
const campo = (rotulo, html) => `<label class="campo"><span>${rotulo}</span>${html}</label>`;
const selVeiculo = (sel) => E.veiculos.length
  ? campo('Veículo', `<select name="veiculo_id">${E.veiculos.filter((v) => v.ativo !== false || v.id === sel).map((v) => `<option value="${v.id}" ${v.id === sel ? 'selected' : ''}>${esc(v.nome)}</option>`).join('')}</select>`)
  : '';
// Campos de valor: digita só números, os 2 últimos viram centavos (como no Nubank).
document.addEventListener('input', (e) => {
  const el = e.target; if (!el.matches?.('input[data-moeda]')) return;
  el.value = R.mascaraValor(el.value); el.classList.remove('calculado');
}, true);
document.addEventListener('focusin', (e) => { const el = e.target; if (el.matches?.('input[data-moeda].calculado')) el.value = ''; });
// Formas de pagamento: as padrão + as que já foram usadas + "Nova forma…".
function pagamentosUsados(padrao) {
  const usadas = [...E.abastecimentos, ...E.despesas, ...E.corridas].map((x) => x.pagamento).filter(Boolean);
  return [...new Set([...padrao, ...usadas])];
}
function campoPagamento(padrao, sel) {
  const lista = pagamentosUsados(padrao);
  if (sel && !lista.includes(sel)) lista.push(sel);
  return campo('Pagamento', `<select name="pagamento"><option value="">—</option>${opcoes(lista, sel)}<option value="__nova">+ Nova forma…</option></select>
    <input name="pagamento_nova" placeholder="ex.: Crédito + Dinheiro" maxlength="40" hidden style="margin-top:8px">`);
}
function ligarPagamento(f) {
  const s = f.pagamento, i = f.pagamento_nova; if (!s || !i) return;
  s.addEventListener('change', () => { i.hidden = s.value !== '__nova'; if (!i.hidden) i.focus(); });
}
const pagamentoDe = (r) => (r.pagamento === '__nova' ? (r.pagamento_nova || '').trim() : r.pagamento) || null;
const leForm = (f) => Object.fromEntries(new FormData(f).entries());

// ---------- dados ----------
async function recarregar() { Object.assign(E, await D.carregarTudo()); }
function todosItens() {
  return [
    ...E.abastecimentos.map((x) => ({ t: 'abast', x, data: x.data, hora: x.hora || '', valor: Number(x.valor) })),
    ...E.corridas.map((x) => ({ t: 'corrida', x, data: x.data, hora: x.inicio || '', valor: Number(x.valor) + Number(x.gorjeta || 0) })),
    ...E.despesas.map((x) => ({ t: 'despesa', x, data: x.data, hora: '', valor: Number(x.valor) })),
  ].sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
}

// ---------- casca ----------
function casca(conteudo) {
  const email = E.usuario?.email || '';
  app.innerHTML = `<main class="principal">
      <header class="topo"><div class="marca"><img src="assets/marca.png" alt=""><h1 class="wordmark"><img src="assets/wordmark.png" alt="driver"><small>CONTROLE DE ABASTECIMENTO</small></h1></div><div class="usuario">${D.modoLocal ? '<span class="selo">modo local</span>' : esc(email)}</div></header>
      ${conteudo}
    </main>
    <button class="fab" id="fab" aria-label="Novo lançamento">${I.mais}</button>
    <nav class="abas">${ABAS.slice(0, 2).map(([k, n]) => `<a href="#${k}" class="${E.aba === k ? 'ativa' : ''}">${I[k]}<span>${n}</span></a>`).join('')}<a href="${PAINEL_URL}">${I.painel}<span>Painel</span></a>${ABAS.slice(2).map(([k, n]) => `<a href="#${k}" class="${E.aba === k ? 'ativa' : ''}">${I[k]}<span>${n}</span></a>`).join('')}</nav>`;
  $('#fab').onclick = escolherNovo;
}
function render() {
  const aba = (location.hash.slice(1) || 'inicio').split('/')[0];
  E.aba = ABAS.some(([k]) => k === aba) ? aba : 'inicio';
  ({ inicio: telaInicio, historico: telaHistorico, ajustes: telaAjustes })[E.aba]();
  ligarItens();
}
window.addEventListener('hashchange', render);

function itemHtml(it) {
  const x = it.x;
  let t = '', o = '', sub = '';
  if (it.t === 'abast') {
    t = `${x.combustivel}${x.litros ? ' · ' + R.dec(x.litros, 2) + ' L' : ''}`;
    o = [x.posto, x.odometro ? x.odometro.toLocaleString('pt-BR') + ' km' : '', x.tanque_cheio ? 'cheio' : 'parcial', quem(x)].filter(Boolean).join(' · ');
    const c = consumosCache()[x.id]; if (c) sub = R.dec(c.kml, 1) + ' km/L';
  } else if (it.t === 'corrida') {
    t = `${x.app}${x.tipo ? ' ' + x.tipo : ''} · ${x.inicio}`;
    o = [x.km != null ? R.dec(x.km, 1) + ' km' : '', x.minutos ? x.minutos + ' min' : '', x.cliente, x.pagamento].filter(Boolean).join(' · ');
    if (Number(x.gorjeta)) sub = 'gorjeta ' + R.reais(x.gorjeta);
  } else {
    t = x.tipo; o = [x.descricao, x.local].filter(Boolean).join(' · ');
  }
  const cls = it.t === 'abast' ? 'abast' : it.t === 'corrida' ? 'corrida' : 'despesa';
  const sinal = it.t === 'corrida' ? '+' : '−';
  return `<li data-t="${it.t}" data-id="${x.id}"><div class="ic ${cls}">${TIPOS[it.t].ic}</div>
    <div class="det"><div class="t">${esc(t)}</div><div class="o">${esc(o) || '&nbsp;'}</div></div>
    <div class="tot">${sinal} ${R.reais(it.valor)}${sub ? `<small>${esc(sub)}</small>` : ''}</div></li>`;
}
// Mostra quem lançou quando não foi a pessoa logada (ex.: Lenita).
function quem(x) {
  if (!x.criado_por || !E.usuario?.email || x.criado_por === E.usuario.email) return '';
  const n = x.criado_por.split('@')[0].replace(/[._\d]+/g, ' ').trim().split(' ')[0];
  return 'por ' + n.charAt(0).toUpperCase() + n.slice(1);
}
function listaAgrupada(itens) {
  if (!itens.length) return '<p class="vazio">Nada lançado aqui ainda.</p>';
  let html = '', dia = '';
  for (const it of itens) {
    if (it.data !== dia) { if (dia) html += '</ul>'; dia = it.data; html += `<div class="dia-sep">${esc(nomeDia(dia))}</div><ul class="lista">`; }
    html += itemHtml(it);
  }
  return html + '</ul>';
}
function ligarItens() {
  app.querySelectorAll('.lista li[data-id]').forEach((li) => { li.onclick = () => editar(li.dataset.t, li.dataset.id); });
  app.querySelectorAll('[data-novo]').forEach((b) => { b.onclick = () => novo(b.dataset.novo, b.dataset.app); });
}
let _cons = null, _consChave = '';
function consumosCache() {
  const ch = E.abastecimentos.length + ':' + (E.abastecimentos.at(-1)?.atualizado_em || '');
  if (ch !== _consChave) { _cons = R.consumos(E.abastecimentos); _consChave = ch; }
  return _cons;
}

// ---------- telas ----------
function telaInicio() {
  const hoje = R.hojeLocal(), mes = R.mesDe(hoje);
  const res = R.resumoMes(mes, E);
  const cons = consumosCache();
  const ultimoKml = [...E.abastecimentos].reverse().find((a) => cons[a.id]);
  const odo = R.ultimoOdometro(veiculoPadrao(), E.abastecimentos, E.despesas);
  const ultimos = todosItens().slice(0, 8);
  casca(`
    ${!E.veiculos.length ? `<div class="faixa">Cadastre seu carro em <a href="#ajustes">Ajustes</a> para separar os lançamentos por veículo.</div>` : ''}
    <div class="atalhos">
      <button class="atalho principal-a c-azul" data-novo="abast">${I.bomba}<b>Abastecer</b><small>combustível, litros e km</small></button>
      <button class="atalho c-violeta" data-novo="corrida" data-app="99">${I.carro}<b>Corrida 99</b><small>ganho, km e minutos</small></button>
      <button class="atalho c-ciano" data-novo="corrida" data-app="Particular">${I.pessoa}<b>Particular</b><small>cliente e pagamento</small></button>
      <button class="atalho c-amarelo" data-novo="despesa">${I.chave}<b>Despesa</b><small>óleo, pneu, lavagem…</small></button>
    </div>
    <section class="cartao">
      <h3>${esc(nomeMes(mes))}</h3>
      <div class="grade-2 resumo-4">
        <div class="metrica"><div class="rotulo">Combustível</div><div class="valor">${R.reais(res.combustivel)}</div><div class="sub">${res.abastecimentos} abastec. · ${R.dec(res.litros, 1)} L</div></div>
        <div class="metrica"><div class="rotulo">Despesas</div><div class="valor">${R.reais(res.despesas)}</div><div class="sub">manutenção e outros</div></div>
        <div class="metrica"><div class="rotulo">Corridas lançadas</div><div class="valor">${R.reais(res.ganhos)}</div><div class="sub">${res.corridas} ${res.corridas === 1 ? 'corrida' : 'corridas'} (99 e particular)</div></div>
        <div class="metrica"><div class="rotulo">Último consumo</div><div class="valor">${ultimoKml ? R.dec(cons[ultimoKml.id].kml, 1) + ' km/L' : '—'}</div><div class="sub">${odo ? 'odômetro ' + odo.toLocaleString('pt-BR') + ' km' : 'informe o odômetro'}</div></div>
      </div>
    </section>
    <section class="cartao"><div class="linha"><h3>Últimos lançamentos</h3><a class="btn pequeno fantasma" href="#historico">Ver tudo</a></div>${listaAgrupada(ultimos)}</section>`);
}

function telaHistorico() {
  const meses = [...new Set([R.mesDe(R.hojeLocal()), ...todosItens().map((i) => R.mesDe(i.data))])].sort().reverse();
  const itens = todosItens().filter((i) => (E.filtroTipo === 'tudo' || i.t === E.filtroTipo) && (E.filtroMes === 'todos' || R.mesDe(i.data) === E.filtroMes));
  const tot = (t) => itens.filter((i) => i.t === t).reduce((s, i) => s + i.valor, 0);
  casca(`
    <div class="filtros">
      <select id="f-mes"><option value="todos">Todos os meses</option>${meses.map((m) => `<option value="${m}" ${m === E.filtroMes ? 'selected' : ''}>${esc(nomeMes(m))}</option>`).join('')}</select>
      <select id="f-tipo">${[['tudo', 'Tudo'], ['abast', 'Abastecimentos'], ['corrida', 'Corridas'], ['despesa', 'Despesas']].map(([k, n]) => `<option value="${k}" ${k === E.filtroTipo ? 'selected' : ''}>${n}</option>`).join('')}</select>
    </div>
    <div class="grade-3" style="margin-bottom:12px">
      <div class="metrica"><div class="rotulo">Combustível</div><div class="valor" style="font-size:1rem">${R.reais(tot('abast'))}</div></div>
      <div class="metrica"><div class="rotulo">Despesas</div><div class="valor" style="font-size:1rem">${R.reais(tot('despesa'))}</div></div>
      <div class="metrica"><div class="rotulo">Corridas</div><div class="valor" style="font-size:1rem">${R.reais(tot('corrida'))}</div></div>
    </div>
    <section class="cartao">${listaAgrupada(itens)}</section>`);
  $('#f-mes').onchange = (e) => { E.filtroMes = e.target.value; render(); };
  $('#f-tipo').onchange = (e) => { E.filtroTipo = e.target.value; render(); };
}

function telaAjustes() {
  casca(`
    <section class="cartao"><div class="linha"><h2>Veículos</h2><button class="btn pequeno" id="novo-veiculo">${I.mais} Adicionar</button></div>
      ${E.veiculos.length ? `<ul class="lista">${E.veiculos.map((v) => `<li data-v="${v.id}"><div class="ic abast">${I.carro}</div><div class="det"><div class="t">${esc(v.nome)}</div><div class="o">${esc([v.placa, v.combustivel_padrao, v.ativo === false ? 'inativo' : ''].filter(Boolean).join(' · ')) || '&nbsp;'}</div></div><div></div></li>`).join('')}</ul>` : '<p class="vazio">Nenhum veículo cadastrado.</p>'}
    </section>
    <section class="cartao pilha"><h2>Conta</h2>
      <p class="mudo">${D.modoLocal ? 'Modo local: os dados ficam só neste aparelho até o site ser ligado ao banco.' : 'Entrou como ' + esc(E.usuario?.email)}</p>
      ${D.modoLocal ? '' : '<div class="grade-2"><button class="btn" id="trocar-senha">Trocar senha</button><button class="btn perigo" id="sair">Sair</button></div>'}
    </section>
    <section class="cartao"><h2>Instalar no iPhone</h2>
      <p class="mudo">No Safari, toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>. O Driver abre como um app, em tela cheia.</p>
    </section>`);
  $('#novo-veiculo').onclick = () => formVeiculo();
  app.querySelectorAll('[data-v]').forEach((li) => { li.onclick = () => formVeiculo(E.veiculos.find((v) => v.id === li.dataset.v)); });
  $('#sair')?.addEventListener('click', async () => { await D.sair(); location.reload(); });
  $('#trocar-senha')?.addEventListener('click', formSenha);
}

// ---------- postos pelo mapa (OpenStreetMap, gratuito, sem chave) ----------
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function buscaPostosOsm(lat, lng, raio = 300) {
  const q = `[out:json][timeout:10];(node(around:${raio},${lat},${lng})[amenity=fuel];way(around:${raio},${lat},${lng})[amenity=fuel];);out center tags;`;
  for (const url of OVERPASS) {
    try {
      const r = await D.comPrazo(fetch(url + '?data=' + encodeURIComponent(q)), 9000);
      if (r.ok) return R.postosOsm(await r.json(), lat, lng);
    } catch { /* tenta o próximo */ }
  }
  throw new Error('Mapa indisponível');
}

// ---------- fotos ----------
// Reduz a foto (no máximo 1600 px) antes de enviar: mais rápido e mais barato.
async function preparaFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir a foto.')); i.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
const FOTOS = [['hodometro', 'Hodômetro'], ['bomba', 'Bomba'], ['nota', 'Nota fiscal']];

// ---------- formulários ----------
function escolherNovo() {
  abrir(`<h2>Novo lançamento</h2><div class="atalhos" style="margin:0">
      <button class="atalho principal-a c-azul" data-n="abast">${I.bomba}<b>Abastecer</b></button>
      <button class="atalho c-violeta" data-n="corrida" data-app="99">${I.carro}<b>Corrida 99</b></button>
      <button class="atalho c-ciano" data-n="corrida" data-app="Particular">${I.pessoa}<b>Particular</b></button>
      <button class="atalho c-amarelo" data-n="despesa">${I.chave}<b>Despesa</b></button></div>
    <div class="acoes"><button class="btn fantasma" id="x">Fechar</button></div>`, (d) => {
    $('#x', d).onclick = fechar;
    d.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => novo(b.dataset.n, b.dataset.app); });
  });
}
function novo(t, appNome) {
  if (t === 'abast') return formAbast();
  if (t === 'corrida') return formCorrida({ app: appNome || '99' });
  return formDespesa();
}
function editar(t, id) {
  const x = E[TIPOS[t].tabela].find((r) => r.id === id); if (!x) return;
  ({ abast: formAbast, corrida: formCorrida, despesa: formDespesa })[t](x);
}
function rodape(x) {
  return `<div class="acoes">${x?.id ? '<button type="button" class="btn perigo esq" id="apagar">Apagar</button>' : ''}<button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario" id="salvar">Salvar</button></div>`;
}
function ligarRodape(d, t, x, montarRegistro) {
  $('#cancelar', d).onclick = fechar;
  ligarPagamento($('form', d));
  $('#apagar', d)?.addEventListener('click', async () => {
    if (!await confirmar('Apagar lançamento?', 'Este lançamento será apagado e não dá para desfazer.', 'Apagar')) return;
    try { await D.excluir(TIPOS[t].tabela, x.id); await recarregar(); render(); aviso('Apagado'); } catch (e) { aviso(e.message, true); }
  });
  $('form', d).onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = $('#salvar', d); btn.disabled = true;
    try {
      const reg = montarRegistro(leForm(ev.target));
      if (!reg) { btn.disabled = false; return; }
      if (x?.id) reg.id = x.id;
      const salvo = await D.salvar(TIPOS[t].tabela, reg);
      fechar(); await recarregar(); render();
      let msg = x?.id ? 'Alterado' : 'Salvo';
      if (t === 'abast') { const c = consumosCache()[salvo.id]; if (c) msg += ` · ${R.dec(c.kml, 1)} km/L`; }
      aviso(msg);
    } catch (e) { console.error(e); aviso(e.message || 'Não foi possível salvar.', true); btn.disabled = false; }
  };
}

function formAbast(x = null) {
  const vId = x?.veiculo_id || veiculoPadrao();
  const v = E.veiculos.find((k) => k.id === vId);
  const ultimo = [...E.abastecimentos].reverse().find((a) => !vId || a.veiculo_id === vId);
  const comb = x?.combustivel || ultimo?.combustivel || v?.combustivel_padrao || 'Etanol';
  const postos = [...new Set(E.abastecimentos.map((a) => a.posto).filter(Boolean))].sort();
  const odoAnt = R.ultimoOdometro(vId, E.abastecimentos.filter((a) => a.id !== x?.id), E.despesas);
  abrir(`<form class="pilha" novalidate><h2>${x ? 'Editar abastecimento' : 'Abastecimento'}</h2>
    <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${x?.data || R.hojeLocal()}">`)}${campo('Hora', `<input type="time" name="hora" value="${x?.hora || R.horaLocal()}">`)}</div>
    ${selVeiculo(vId)}
    <div class="fotos"><span>Preencher por foto</span><div class="fotos-bts">${FOTOS.map(([k, n]) => `<label class="btn pequeno">${I.camera}${n}<input type="file" accept="image/*" capture="environment" data-foto="${k}" hidden></label>`).join('')}</div><div class="dica" id="dica-foto"></div></div>
    ${campo('Combustível', chips('combustivel', R.COMBUSTIVEIS, R.COMBUSTIVEIS.includes(comb) ? comb : 'Etanol'))}
    ${campo('Odômetro (km)', `<input name="odometro" inputmode="numeric" placeholder="${odoAnt ? 'último: ' + odoAnt.toLocaleString('pt-BR') : 'km do painel'}" value="${x?.odometro ?? ''}">`)}
    <div class="dica" id="dica-odo"></div>
    <div class="grade-3">
      ${campo('Preço/L', `<input name="preco_litro" inputmode="numeric" data-moeda value="${x?.preco_litro != null ? R.dec(x.preco_litro, 2) : ''}">`)}
      ${campo('Litros', `<input name="litros" inputmode="decimal" value="${x?.litros != null ? R.dec(x.litros, 2) : ''}">`)}
      ${campo('Total R$', `<input name="valor" inputmode="numeric" data-moeda value="${x?.valor != null ? R.dec(x.valor, 2) : ''}">`)}
    </div>
    <div class="fraco">Preencha dois dos três; o terceiro é calculado.</div>
    <label class="chave"><span>Tanque cheio</span><input type="checkbox" name="tanque_cheio" ${x ? (x.tanque_cheio ? 'checked' : '') : 'checked'}></label>
    <label class="campo"><span>Posto</span><div class="com-botao"><input name="posto" list="postos" autocomplete="off" value="${esc(x?.posto || '')}"><button type="button" class="btn" id="localizar" aria-label="Achar o posto pela localização">${I.pino}</button></div><datalist id="postos">${postos.map((p) => `<option value="${esc(p)}">`).join('')}</datalist></label>
    <div class="dica" id="dica-posto"></div><div class="chips" id="sug-postos"></div>
    ${campoPagamento(['Pix', 'Débito', 'Crédito', 'Dinheiro', 'Crédito + Dinheiro'], x?.pagamento)}
    <details class="mais" ${x?.obs ? 'open' : ''}><summary>Mais detalhes</summary><div class="pilha">
      ${campo('Observação', `<textarea name="obs">${esc(x?.obs || '')}</textarea>`)}
    </div></details>
    ${rodape(x)}</form>`, (d) => {
    const f = $('form', d);
    const ordem = [];  // campos que a pessoa digitou, do mais recente para o mais antigo
    const nomes = ['preco_litro', 'litros', 'valor'];
    if (x) nomes.forEach((n) => { if (f[n].value) ordem.push(n); });
    const recalcula = () => {
      const alvo = nomes.find((n) => !ordem.slice(0, 2).includes(n));
      if (ordem.length < 2) return;
      const base = Object.fromEntries(nomes.map((n) => [n, n === alvo ? null : f[n].value]));
      const c = R.completaAbastecimento(base);
      f[alvo].value = c[alvo] == null ? '' : R.dec(c[alvo], 2);
      nomes.forEach((n) => f[n].classList.toggle('calculado', n === alvo));
    };
    nomes.forEach((n) => f[n].addEventListener('input', () => {
      const i = ordem.indexOf(n); if (i >= 0) ordem.splice(i, 1); ordem.unshift(n);
      if (f[n].value === '') ordem.splice(ordem.indexOf(n), 1);
      recalcula();
    }));
    f.odometro.addEventListener('input', () => {
      const o = R.num(f.odometro.value);
      $('#dica-odo', d).textContent = o && odoAnt ? (o > odoAnt ? `+${(o - odoAnt).toLocaleString('pt-BR')} km desde o último registro` : 'Menor que o último odômetro registrado') : '';
    });
    let local = x?.lat != null ? { lat: Number(x.lat), lng: Number(x.lng), precisao: x.precisao } : null;
    const dica = $('#dica-posto', d), sug = $('#sug-postos', d);
    const localizar = async (auto) => {
      if (!navigator.geolocation) { if (!auto) dica.textContent = 'Este aparelho não informa a localização.'; return; }
      dica.textContent = 'Procurando o posto pela localização…'; sug.innerHTML = '';
      try {
        const pos = await new Promise((ok, erro) => navigator.geolocation.getCurrentPosition(ok, erro, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }));
        local = { lat: pos.coords.latitude, lng: pos.coords.longitude, precisao: Math.round(pos.coords.accuracy) };
        const conhecido = R.postoConhecido(E.abastecimentos, local.lat, local.lng);
        let lista = [];
        try { lista = await buscaPostosOsm(local.lat, local.lng); } catch { /* sem mapa: usa só o histórico */ }
        if (conhecido) lista = [{ nome: conhecido.nome, distancia: conhecido.distancia }, ...lista.filter((p) => p.nome.toLowerCase() !== conhecido.nome.toLowerCase())];
        if (!lista.length) { dica.textContent = 'Nenhum posto encontrado aqui perto. Digite o nome.'; return; }
        if (!f.posto.value || auto !== 'manter') f.posto.value = lista[0].nome;
        dica.textContent = `${conhecido ? 'Posto onde você já abasteceu' : 'Posto mais perto'} (${lista[0].distancia} m).${lista.length > 1 ? ' Outros por perto:' : ''}`;
        sug.innerHTML = lista.slice(1, 5).map((p) => `<button type="button" class="btn pequeno" data-p="${esc(p.nome)}">${esc(p.nome)} · ${p.distancia} m</button>`).join('');
        sug.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { f.posto.value = b.dataset.p; }; });
      } catch (e) {
        dica.textContent = e?.code === 1 ? 'Localização negada. Libere em Ajustes › Privacidade › Serviços de Localização › Safari.' : 'Não foi possível achar a localização. Digite o nome do posto.';
      }
    };
    $('#localizar', d).onclick = () => localizar(false);
    const dicaFoto = $('#dica-foto', d);
    const preenche = (nome, valor, casas) => {
      if (valor == null || valor === '') return false;
      const el = f[nome]; if (!el) return false;
      el.value = casas != null ? R.dec(valor, casas) : String(valor);
      el.classList.add('lido'); el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    };
    d.querySelectorAll('input[data-foto]').forEach((inp) => inp.addEventListener('change', async () => {
      const arq = inp.files?.[0]; inp.value = ''; if (!arq) return;
      dicaFoto.textContent = 'Lendo a foto…';
      d.querySelectorAll('.fotos .btn').forEach((b) => b.setAttribute('aria-disabled', 'true'));
      try {
        const l = await D.lerFoto(inp.dataset.foto, await preparaFoto(arq));
        const lidos = [];
        if (preenche('odometro', l.odometro != null ? Math.round(l.odometro) : null)) lidos.push('odômetro');
        // preço e litros primeiro; o total por último (assim o total lido prevalece)
        if (preenche('preco_litro', l.preco_litro, 2)) lidos.push('preço');
        if (preenche('litros', l.litros, 2)) lidos.push('litros');
        if (preenche('valor', l.valor, 2)) lidos.push('total');
        if (l.combustivel) { const c = f.querySelector(`input[name=combustivel][value="${l.combustivel}"]`); if (c) { c.checked = true; lidos.push('combustível'); } }
        if (l.posto && preenche('posto', l.posto)) lidos.push('posto');
        if (l.data && /^\d{4}-\d{2}-\d{2}$/.test(l.data) && preenche('data', l.data)) lidos.push('data');
        if (l.hora && /^\d{2}:\d{2}$/.test(l.hora) && preenche('hora', l.hora)) lidos.push('hora');
        if (l.pagamento && f.pagamento && [...f.pagamento.options].some((o) => o.value === l.pagamento)) { f.pagamento.value = l.pagamento; lidos.push('pagamento'); }
        dicaFoto.textContent = (lidos.length ? 'Lido: ' + lidos.join(', ') + '. Confira antes de salvar.' : 'Não achei dados na foto.') + (l.observacao ? ' ' + l.observacao : '');
      } catch (e) { dicaFoto.textContent = e.message; }
      finally { d.querySelectorAll('.fotos .btn').forEach((b) => b.removeAttribute('aria-disabled')); }
    }));
    if (!x) localizar(true);
    ligarRodape(d, 'abast', x, (r) => {
      const c = R.completaAbastecimento(r);
      if (!r.data || c.valor == null) { aviso('Informe a data e o valor (ou preço e litros).', true); return null; }
      return {
        data: r.data, hora: r.hora || null, veiculo_id: r.veiculo_id || null, combustivel: r.combustivel,
        odometro: R.num(r.odometro) != null ? Math.round(R.num(r.odometro)) : null,
        preco_litro: c.preco_litro, litros: c.litros, valor: c.valor, tanque_cheio: !!r.tanque_cheio,
        posto: r.posto?.trim() || null, pagamento: pagamentoDe(r), obs: r.obs?.trim() || null,
        ...(local ? { lat: local.lat, lng: local.lng, precisao: local.precisao ?? null } : {}),
      };
    });
  });
}

function formCorrida(x = {}) {
  const editando = !!x.id;
  const appNome = x.app || '99';
  const vId = x.veiculo_id || veiculoPadrao();
  abrir(`<form class="pilha" novalidate><h2>${editando ? 'Editar corrida' : appNome === 'Particular' ? 'Corrida particular' : 'Corrida ' + esc(appNome)}</h2>
    ${campo('App', chips('app', R.APPS, appNome))}
    <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${x.data || R.hojeLocal()}">`)}${campo('Início', `<input type="time" name="inicio" required value="${x.inicio || R.horaLocal()}">`)}</div>
    <div class="grade-3">
      ${campo('Ganho R$', `<input name="valor" inputmode="numeric" data-moeda required value="${x.valor != null ? R.dec(x.valor, 2) : ''}">`)}
      ${campo('Km', `<input name="km" inputmode="decimal" value="${x.km != null ? R.dec(x.km, 1) : ''}">`)}
      ${campo('Minutos', `<input name="minutos" inputmode="numeric" value="${x.minutos ?? ''}">`)}
    </div>
    <div class="grade-2">
      ${campoPagamento(R.PAGAMENTOS, x.pagamento)}
      ${campo('Gorjeta R$', `<input name="gorjeta" inputmode="numeric" data-moeda value="${Number(x.gorjeta) ? R.dec(x.gorjeta, 2) : ''}">`)}
    </div>
    <div id="bloco-part">${campo('Cliente', `<input name="cliente" value="${esc(x.cliente || '')}">`)}</div>
    <details class="mais" ${x.pago_usuario || x.tipo || x.obs ? 'open' : ''}><summary>Mais detalhes</summary><div class="pilha">
      ${campo('Pago pelo passageiro R$ (a taxa do app é a diferença)', `<input name="pago_usuario" inputmode="numeric" data-moeda value="${x.pago_usuario != null ? R.dec(x.pago_usuario, 2) : ''}">`)}
      ${campo('Categoria', `<input name="tipo" placeholder="Pop, Pop Expresso, Comfort…" value="${esc(x.tipo || '')}">`)}
      ${selVeiculo(vId)}
      ${campo('Observação', `<textarea name="obs">${esc(x.obs || '')}</textarea>`)}
    </div></details>
    ${rodape(editando ? x : null)}</form>`, (d) => {
    const f = $('form', d);
    const ajusta = () => { $('#bloco-part', d).hidden = f.app.value !== 'Particular'; };
    f.querySelectorAll('input[name=app]').forEach((i) => i.addEventListener('change', ajusta)); ajusta();
    ligarRodape(d, 'corrida', editando ? x : null, (r) => {
      const valor = R.num(r.valor);
      if (!r.data || !r.inicio || valor == null) { aviso('Informe data, início e ganho.', true); return null; }
      const minutos = R.num(r.minutos);
      return {
        app: r.app, data: r.data, inicio: r.inicio, minutos: minutos != null ? Math.round(minutos) : null,
        fim: minutos != null ? R.somaHora(r.inicio, minutos) : null, km: R.num(r.km), valor,
        gorjeta: R.num(r.gorjeta) || 0, pago_usuario: R.num(r.pago_usuario), pagamento: pagamentoDe(r),
        cliente: r.app === 'Particular' ? (r.cliente?.trim() || null) : null, tipo: r.tipo?.trim() || null,
        veiculo_id: r.veiculo_id || vId || null, obs: r.obs?.trim() || null,
      };
    });
  });
}

function formDespesa(x = null) {
  const vId = x?.veiculo_id || veiculoPadrao();
  abrir(`<form class="pilha" novalidate><h2>${x ? 'Editar despesa' : 'Despesa'}</h2>
    ${campo('Tipo', chips('tipo', R.TIPOS_DESPESA, x?.tipo || 'Manutenção'))}
    <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${x?.data || R.hojeLocal()}">`)}${campo('Valor R$', `<input name="valor" inputmode="numeric" data-moeda required value="${x?.valor != null ? R.dec(x.valor, 2) : ''}">`)}</div>
    ${campo('Descrição', `<input name="descricao" placeholder="ex.: troca de pastilhas" value="${esc(x?.descricao || '')}">`)}
    <details class="mais" ${x?.odometro || x?.local ? 'open' : ''}><summary>Mais detalhes</summary><div class="pilha">
      ${selVeiculo(vId)}
      ${campo('Odômetro (km)', `<input name="odometro" inputmode="numeric" value="${x?.odometro ?? ''}">`)}
      ${campo('Local / oficina', `<input name="local" value="${esc(x?.local || '')}">`)}
    </div></details>
    ${rodape(x)}</form>`, (d) => {
    ligarRodape(d, 'despesa', x, (r) => {
      const valor = R.num(r.valor);
      if (!r.data || valor == null) { aviso('Informe a data e o valor.', true); return null; }
      return {
        tipo: r.tipo, data: r.data, valor, descricao: r.descricao?.trim() || null, veiculo_id: r.veiculo_id || vId || null,
        odometro: R.num(r.odometro) != null ? Math.round(R.num(r.odometro)) : null, local: r.local?.trim() || null,
      };
    });
  });
}

function formVeiculo(x = null) {
  abrir(`<form class="pilha" novalidate><h2>${x ? 'Editar veículo' : 'Novo veículo'}</h2>
    ${campo('Nome', `<input name="nome" required placeholder="ex.: Versa Vermelho" value="${esc(x?.nome || '')}">`)}
    <div class="grade-2">${campo('Placa', `<input name="placa" autocapitalize="characters" value="${esc(x?.placa || '')}">`)}
    ${campo('Combustível usual', `<select name="combustivel_padrao">${opcoes(R.COMBUSTIVEIS, x?.combustivel_padrao || 'Etanol')}</select>`)}</div>
    <label class="chave"><span>Em uso</span><input type="checkbox" name="ativo" ${x?.ativo === false ? '' : 'checked'}></label>
    <div class="acoes"><button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario" id="salvar">Salvar</button></div></form>`, (d) => {
    $('#cancelar', d).onclick = fechar;
    $('form', d).onsubmit = async (ev) => {
      ev.preventDefault();
      const r = leForm(ev.target);
      if (!r.nome?.trim()) return aviso('Informe o nome do veículo.', true);
      try {
        await D.salvar('veiculos', { ...(x?.id ? { id: x.id } : {}), nome: r.nome.trim(), placa: r.placa?.trim().toUpperCase() || null, combustivel_padrao: r.combustivel_padrao, ativo: !!r.ativo });
        fechar(); await recarregar(); render(); aviso('Salvo');
      } catch (e) { aviso(e.message, true); }
    };
  });
}

function formSenha() {
  abrir(`<form class="pilha"><h2>Trocar senha</h2>${campo('Nova senha', '<input type="password" name="s" minlength="8" autocomplete="new-password" required>')}
    <div class="acoes"><button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario">Salvar</button></div></form>`, (d) => {
    $('#cancelar', d).onclick = fechar;
    $('form', d).onsubmit = async (ev) => {
      ev.preventDefault();
      try { await D.trocarSenha(ev.target.s.value); fechar(); aviso('Senha alterada'); } catch (e) { aviso(e.message, true); }
    };
  });
}

// ---------- login e início ----------
function telaLogin(msg = '') {
  app.innerHTML = `<div class="login"><form class="cartao pilha" id="login">
      <img src="assets/marca.png" alt=""><h1 class="wordmark"><img src="assets/wordmark.png" alt="driver"><small>CONTROLE DE ABASTECIMENTO</small></h1>
      ${msg ? `<div class="faixa">${esc(msg)}</div>` : ''}
      ${campo('E-mail', '<input type="email" name="email" autocomplete="username" required>')}
      ${campo('Senha', '<input type="password" name="senha" autocomplete="current-password" required>')}
      <button class="btn primario largo">Entrar</button>
      <button type="button" class="btn fantasma largo" id="esqueci">Esqueci a senha</button></form></div>`;
  $('#login').onsubmit = async (ev) => {
    ev.preventDefault(); const f = ev.target; const b = $('button', f); b.disabled = true;
    try { await D.entrar(f.email.value.trim(), f.senha.value); await iniciar(); } catch (e) { aviso(e.message, true); b.disabled = false; }
  };
  $('#esqueci').onclick = async () => {
    const email = $('#login').email.value.trim(); if (!email) return aviso('Digite o e-mail primeiro.', true);
    try { await D.recuperarSenha(email); aviso('Enviamos um link para o seu e-mail.'); } catch (e) { aviso(e.message, true); }
  };
}

async function iniciar() {
  try {
    E.usuario = await D.usuarioAtual();
    if (!E.usuario) return telaLogin();
    if (new URLSearchParams(location.search).get('volta') === 'painel' && !D.modoLocal) return location.replace('painel/');
    await recarregar();
    render();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="login"><div class="cartao pilha"><h2>Não foi possível abrir</h2><p class="mudo">${esc(e.message)}</p><button class="btn primario largo" onclick="location.reload()">Tentar de novo</button></div></div>`;
  }
}
D.aoMudarSessao((ev) => { if (ev === 'PASSWORD_RECOVERY') formSenha(); if (ev === 'SIGNED_OUT') telaLogin(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && E.usuario) recarregar().then(render).catch(() => {}); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
iniciar();
