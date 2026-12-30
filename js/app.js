import * as R from './regras.js';
import * as D from './dados.js';
import './tags.js';
import './olho.js';
import { criaConferencia } from './mapa.js';
import { mesmoNome } from './rota.js';
import { versaoNova, atualiza, retoma } from './versao.js';
import * as C from './calculo.js';
import * as K from './coleta.js';
import { PEDAGIOS, PEDAGIOS_EM } from './pedagios.js';
import { criaParadas, paraBanco, destinosDe, trajetoDe } from './paradas.js';
import { criaCarro } from './carro.js';
import { campoComprovantes } from './comprovantes.js';
import * as A from './avisos.js';
import { criaTutorial } from './tutorial.js';
import { GUIAS, TELAS, JANELAS } from './tutorial-textos.js';
import { FORMAS, textoOrcamento, telefoneBR, linkWhats, minPrevisto, compara, resumoReal, pct } from './orcamentos.js';

const T = globalThis.dryverTags;
const O = globalThis.dryverOlho;  // O.reais: valor na tela, some com o olho fechado. R.reais: sempre o valor de verdade.
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const dlg = $('#dialogo');
let coletandoAqui = '';  // texto do andamento enquanto este navegador coleta pela extensão
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const E = { usuario: null, veiculos: [], abastecimentos: [], despesas: [], corridas: [], postos: [], postosAtivo: false, jornadas: [], jornadasAtivo: false, coleta: null, aConfirmar: [], lugares: [], orcamentos: [], itensManut: [], servicos: [], contas: [], fichas: [], comprovantes: [], aba: 'inicio', filtroTipo: 'tudo', filtroTag: '', filtroMes: R.mesDe(R.hojeLocal()) };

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
  sol: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  lua: ic('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  raio: ic('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  coleta: ic('<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  play: ic('<path d="M7 4v16l13-8z"/>'),
  pausa: ic('<path d="M8 5v14M16 5v14"/>'),
  parar: ic('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  relogio: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};
const ABAS = [['inicio', 'Início'], ['historico', 'Histórico'], ['carro', 'Carro'], ['ajustes', 'Ajustes']];
const PAINEL_URL = 'painel/';
const TIPOS = {
  abast: { tabela: 'abastecimentos', nome: 'Abastecimento', ic: I.bomba },
  corrida: { tabela: 'corridas', nome: 'Corrida', ic: I.carro },
  despesa: { tabela: 'despesas', nome: 'Despesa', ic: I.chave },
  jornada: { tabela: 'jornadas', nome: 'Jornada', ic: I.relogio },
};

// ---------- utilidades ----------
let tAviso;
function aviso(msg, erro = false) {
  const a = $('#aviso'); a.textContent = O.texto(msg); a.className = 'visivel' + (erro ? ' erro' : '');
  clearTimeout(tAviso); tAviso = setTimeout(() => { a.className = ''; }, erro ? 4500 : 2600);
}
// Foco no título ao abrir: assim o teclado do iPhone não sobe sozinho.
const focoTitulo = (d) => { const h = d.querySelector('h2'); if (h) { h.tabIndex = -1; h.autofocus = true; } };
function abrir(html, montar) { dlg.innerHTML = html; focoTitulo(dlg); if (!dlg.open) dlg.showModal(); montar?.(dlg); guiaDaJanela(dlg); }
const fechar = () => dlg.open && dlg.close();
// Segunda janela, por cima da primeira (ex.: cadastrar um posto sem perder o abastecimento).
let dlg2 = null;
function abrir2(html, montar) {
  if (!dlg2) { dlg2 = document.createElement('dialog'); dlg2.id = 'dialogo2'; document.body.append(dlg2); }
  dlg2.innerHTML = html; focoTitulo(dlg2); if (!dlg2.open) dlg2.showModal(); montar?.(dlg2); guiaDaJanela(dlg2);
}
const fechar2 = () => dlg2?.open && dlg2.close();

// ---------- tutorial guiado ----------
// Os textos ficam em tutorial-textos.js. A janela que tem explicação leva data-guia="nome" (JANELAS) e ganha o "?".
const tutorial = criaTutorial({ guias: GUIAS, ler: D.lerTutorial, salvar: D.salvarTutorial, aviso, pagina: () => app,
  caixa: () => (dlg2?.open ? dlg2 : dlg.open ? dlg : null) });
const guiasDe = (d) => JANELAS[d.querySelector('[data-guia]')?.dataset.guia] || [];
function guiaDaJanela(d) {
  tutorial.fim();
  if (!guiasDe(d).length) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'tut-ajuda'; b.textContent = '?'; b.setAttribute('aria-label', 'Como preencher');
  b.onclick = () => tutorial.rever(guiasDe(d));
  d.prepend(b); tutorial.confere(guiasDe(d));
}
/** A janela mudou (outra opção, rota pronta): mostra a explicação da parte que apareceu. */
function confereGuia() { const d = dlg2?.open ? dlg2 : dlg.open ? dlg : null; if (d) tutorial.confere(guiasDe(d)); else if (E.usuario && $('.casca')) tutorial.confere(TELAS[E.aba]); }
document.addEventListener('change', (e) => { if (e.target.matches?.('dialog input[type=radio], dialog input[type=checkbox], dialog select')) confereGuia(); });

// ---------- tema claro / escuro ----------
const TEMAS = [['escuro', 'Escuro'], ['claro', 'Claro (sol forte)'], ['auto', 'Automático (igual ao iPhone)']];
function temaSalvo() { try { return localStorage.getItem('driver-tema') || 'escuro'; } catch { return 'escuro'; } }
const temaClaro = (t = temaSalvo()) => t === 'claro' || (t === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
function aplicaTema(t = temaSalvo()) {
  document.documentElement.dataset.tema = t;
  try { localStorage.setItem('driver-tema', t); } catch { /* aba privada */ }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', temaClaro(t) ? '#f4f3f8' : '#0b0a14');
}
aplicaTema();
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (temaSalvo() === 'auto') { aplicaTema('auto'); if (E.usuario) render(); } });
// Só fecha se o toque começou e terminou fora (soltar um pino do mapa fora da folha não fecha).
let tocouFora = false;
dlg.addEventListener('pointerdown', (e) => { tocouFora = e.target === dlg; });
dlg.addEventListener('click', (e) => { if (e.target === dlg && tocouFora) fechar(); });
// Ao voltar para o app e a cada 10 min: atualiza sozinho, mas nunca com um formulário aberto.
async function confereVersao() { if (document.hidden || coletandoAqui || $('dialog[open]')) return; const nova = await versaoNova(); if (nova && !coletandoAqui && !$('dialog[open]')) await atualiza(nova); }
setInterval(confereVersao, 10 * 60000);
document.addEventListener('visibilitychange', confereVersao);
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
const eletricoPadrao = () => E.veiculos.find((v) => v.id === veiculoPadrao())?.motor === 'Elétrico';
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
// Campo de tags do formulário: as já usadas nessa tabela vêm antes das sugestões.
const campoTags = (d, tabela, valores, principal = false) => T.campo($('#tags', d), { valores, principal, sugestoes: T.sugere(tabela, E[tabela].map((x) => x.tags)) });
const etiquetas = (tags) => (tags?.length ? `<div class="tags-item">${tags.map((g) => `<span>${esc(g)}</span>`).join('')}</div>` : '');
const semTags = (salvo) => !!salvo?._perdidas?.includes('tags') && (aviso('Salvo, mas sem as tags. Falta rodar o arquivo banco/012-tags-jornadas-postos.sql no Supabase.', true), true);
const leForm = (f) => Object.fromEntries(new FormData(f).entries());

// ---------- dados ----------
async function recarregar() { Object.assign(E, await D.carregarTudo()); }
// Hora da despesa: a informada; nas antigas (sem hora), a hora em que foi lançada.
const horaDespesa = (x) => (x.hora ? String(x.hora).slice(0, 5) : x.criado_em && R.hojeLocal(new Date(x.criado_em)) === x.data ? R.horaLocal(new Date(x.criado_em)) : '');
function todosItens() {
  return [
    ...E.abastecimentos.map((x) => ({ t: 'abast', x, data: x.data, hora: x.hora || '', valor: Number(x.valor) })),
    ...E.corridas.map((x) => ({ t: 'corrida', x, data: x.data, hora: x.inicio || '', valor: Number(x.valor) + Number(x.gorjeta || 0) })),
    ...E.despesas.map((x) => ({ t: 'despesa', x, data: x.data, hora: horaDespesa(x), valor: Number(x.valor) })),
    ...E.jornadas.filter((x) => x.fim).map((x) => ({ t: 'jornada', x, data: R.hojeLocal(new Date(x.inicio)), hora: R.horaLocal(new Date(x.inicio)), valor: 0 })),
  ].sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
}

// ---------- casca ----------
// Celular: marca no alto e abas embaixo. A partir de 960 px: menu na lateral e título da tela (styles.css).
const TITULOS = { inicio: 'Início', historico: 'Histórico', carro: 'Carro', ajustes: 'Ajustes' };
function casca(conteudo) {
  const email = E.usuario?.email || '';
  const marca = (tag) => `<div class="marca"><img src="assets/marca.png" alt=""><${tag} class="wordmark"><img src="assets/wordmark.png" alt="dryver"><small>CONTROLE DE ABASTECIMENTO</small></${tag}></div>`;
  const link = ([k, n]) => `<a href="#${k}" class="${E.aba === k ? 'ativa' : ''}"${E.aba === k ? ' aria-current="page"' : ''}>${I[k]}<span>${n}</span></a>`;
  app.innerHTML = `<div class="casca">
    <div class="lateral">${marca('div')}<button class="btn primario so-pc" data-lancar>${I.mais} Novo lançamento</button>
      <nav class="abas" aria-label="Telas">${ABAS.slice(0, 3).map(link).join('')}<a href="${PAINEL_URL}">${I.painel}<span>Painel</span></a>${ABAS.slice(3).map(link).join('')}</nav></div>
    <main class="principal tela-${E.aba}">
      <header class="topo">${marca('h1')}<h1 class="titulo-tela so-pc">${TITULOS[E.aba]}</h1><div class="topo-dir"><div class="usuario">${D.modoLocal ? '<span class="selo">modo local</span>' : esc(email)}</div><button class="tema-bt" id="olho-bt" aria-label="${O.rotulo()}" title="${O.rotulo()}">${O.icone()}</button><button class="tema-bt" id="tema-bt" aria-label="${temaClaro() ? 'Usar tema escuro' : 'Usar tema claro (sol forte)'}">${temaClaro() ? I.lua : I.sol}</button><button class="tema-bt" id="como-usar" aria-label="Como usar esta tela">?<span>Como usar</span></button></div></header>
      <div class="conteudo">${conteudo}</div>
    </main>
    <button class="fab" id="fab" data-lancar aria-label="Novo lançamento">${I.mais}</button></div>`;
  app.querySelectorAll('[data-lancar]').forEach((b) => { b.onclick = escolherNovo; });
  $('#olho-bt').onclick = () => { O.muda(); $('#olho-bt')?.focus({ preventScroll: true }); };
  $('#tema-bt').onclick = () => { aplicaTema(temaClaro() ? 'escuro' : 'claro'); render(); };
  $('#como-usar').onclick = () => tutorial.rever(TELAS[E.aba]);
}
window.addEventListener('olho', () => { if (E.usuario && $('.casca')) render(); });
function render() {
  const aba = (location.hash.slice(1) || 'inicio').split('/')[0];
  E.aba = ABAS.some(([k]) => k === aba) ? aba : 'inicio';
  clearInterval(tCron);
  ({ inicio: telaInicio, historico: telaHistorico, carro: carro.tela, ajustes: telaAjustes })[E.aba]();
  ligarItens(); ligarJornada(); ligarOrcamentos();
  if (!$('dialog[open]')) confereGuia();
}
window.addEventListener('hashchange', render);

function itemHtml(it) {
  const x = it.x;
  let t = '', o = '', sub = '';
  if (it.t === 'abast') {
    const el = R.ehEletrico(x.combustivel);
    t = el ? `Recarga${x.litros ? ' · ' + R.dec(x.litros, 1) + ' kWh' : ''}` : `${x.combustivel}${x.litros ? ' · ' + R.dec(x.litros, 2) + ' L' : ''}`;
    o = [x.posto, x.odometro ? x.odometro.toLocaleString('pt-BR') + ' km' : '', x.tanque_cheio ? (el ? '100%' : 'cheio') : 'parcial', quem(x)].filter(Boolean).join(' · ');
    const c = consumosCache()[x.id]; if (c) sub = R.dec(c.kml, 1) + ' ' + R.unidadeConsumo(x.combustivel);
  } else if (it.t === 'corrida') {
    t = `${x.app}${x.tipo ? ' ' + x.tipo : ''} · ${x.inicio}`;
    o = [x.km != null ? R.dec(x.km, 1) + ' km' : '', x.minutos ? x.minutos + ' min' : '', x.cliente, trajetoDe(x), x.pagamento].filter(Boolean).join(' · ');
    sub = [Number(x.gorjeta) ? 'gorjeta ' + O.reais(x.gorjeta) : '', Number(x.pedagio) ? 'pedágio −' + O.reais(x.pedagio) : ''].filter(Boolean).join(' · ');
  } else if (it.t === 'jornada') {
    t = 'Jornada · ' + R.duracaoCurta(R.tempoJornada(x));
    o = [`${R.horaLocal(new Date(x.inicio))}–${R.horaLocal(new Date(x.fim))}`, (x.pausas || []).length ? (x.pausas.length + (x.pausas.length === 1 ? ' pausa' : ' pausas')) : '', quem(x)].filter(Boolean).join(' · ');
    const km = x.km_fim != null && x.km_inicio != null ? x.km_fim - x.km_inicio : null;
    return `<li data-t="jornada" data-id="${x.id}"><div class="ic corrida">${I.relogio}</div>
    <div class="det"><div class="t">${esc(t)}</div><div class="o">${esc(o)}</div>${etiquetas(x.tags)}</div>
    <div class="tot">${km != null ? km.toLocaleString('pt-BR') + ' km' : '—'}</div></li>`;
  } else {
    t = x.tipo; o = [horaDespesa(x), E.comprovantes.some((c) => c.despesa_id === x.id) ? 'com comprovante' : '', x.descricao, x.local].filter(Boolean).join(' · ');
  }
  const cls = it.t === 'abast' ? 'abast' : it.t === 'corrida' ? 'corrida' : 'despesa';
  const sinal = it.t === 'corrida' ? '+' : '−';
  const icone = it.t === 'abast' && R.ehEletrico(x.combustivel) ? I.raio : TIPOS[it.t].ic;
  return `<li data-t="${it.t}" data-id="${x.id}"><div class="ic ${cls}">${icone}</div>
    <div class="det"><div class="t">${esc(t)}</div><div class="o">${esc(O.texto(o)) || '&nbsp;'}</div>${etiquetas(x.tags)}</div>
    <div class="tot">${sinal} ${O.reais(it.valor)}${sub ? `<small>${esc(sub)}</small>` : ''}</div></li>`;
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
  $('[data-calcular]', app)?.addEventListener('click', () => formCalculo());
  app.querySelectorAll('[data-novo]').forEach((b) => { b.onclick = () => novo(b.dataset.novo, b.dataset.app); });
}
let _cons = null, _consChave = '';
function consumosCache() {
  const ch = E.abastecimentos.length + ':' + (E.abastecimentos.at(-1)?.atualizado_em || '');
  if (ch !== _consChave) { _cons = R.consumos(E.abastecimentos); _consChave = ch; }
  return _cons;
}

// ---------- jornada de trabalho ----------
const minhaJornada = () => [...E.jornadas].reverse().find((j) => !j.fim && (D.modoLocal || !j.criado_por || j.criado_por === E.usuario?.email));
const odoJornadas = () => [...E.jornadas, ...E.corridas].flatMap((j) => [{ veiculo_id: j.veiculo_id, odometro: j.km_inicio }, { veiculo_id: j.veiculo_id, odometro: j.km_fim }]).filter((x) => x.odometro != null);
const ultimoKm = (vId, semId) => R.ultimoOdometro(vId, [...E.abastecimentos, ...odoJornadas().filter(() => true)].filter((a) => a.id == null || a.id !== semId), E.despesas);
let tCron = null;
function cartaoJornada() {
  if (!E.jornadasAtivo) return '<div class="faixa">Jornada de trabalho: para ligar, rode <b>banco/005-jornadas.sql</b> no SQL Editor do Supabase.</div>';
  const j = minhaJornada();
  if (!j) {
    const ult = [...E.jornadas].reverse().find((z) => z.fim);
    return `<section class="cartao jornada"><div class="linha"><div><h3>Jornada</h3><div class="fraco">${ult ? `Última: ${esc(dataCurta(R.hojeLocal(new Date(ult.inicio))))} · ${R.duracaoCurta(R.tempoJornada(ult))}${ult.km_fim != null && ult.km_inicio != null ? ' · ' + (ult.km_fim - ult.km_inicio).toLocaleString('pt-BR') + ' km' : ''}` : 'Marque o início para medir o tempo e os km reais de trabalho.'}</div></div>
      <button class="btn primario" id="j-iniciar">${I.play} Iniciar</button></div></section>`;
  }
  const pausa = R.emPausa(j);
  const horas = (Date.now() - new Date(j.inicio).getTime()) / 36e5;
  return `<section class="cartao jornada aberta${pausa ? ' pausada' : ''}">
    <div class="linha"><h3>${pausa ? 'Jornada em pausa' : 'Jornada em andamento'}</h3><button class="btn pequeno fantasma" id="j-ajustar">Ajustar</button></div>
    <div class="cron num" id="j-cron">${R.cronometro(R.tempoJornada(j))}</div>
    <div class="fraco">desde ${esc(R.horaLocal(new Date(j.inicio)))}${new Date(j.inicio).toDateString() !== new Date().toDateString() ? ' de ' + esc(dataCurta(R.hojeLocal(new Date(j.inicio)))) : ''}${j.km_inicio != null ? ' · km ' + j.km_inicio.toLocaleString('pt-BR') : ''}${(j.pausas || []).length ? ' · ' + (j.pausas || []).length + (j.pausas.length === 1 ? ' pausa' : ' pausas') : ''}</div>
    ${horas > 16 ? '<div class="faixa" style="margin:10px 0 0">Aberta há mais de 16 horas. Esqueceu de encerrar? Ao encerrar, dá para corrigir a hora do fim.</div>' : ''}
    <div class="grade-2" style="margin-top:12px"><button class="btn" id="j-pausa">${pausa ? I.play + ' Retomar' : I.pausa + ' Pausar'}</button><button class="btn primario" id="j-encerrar">${I.parar} Encerrar</button></div>
  </section>`;
}
function ligarJornada() {
  clearInterval(tCron);
  const j = minhaJornada();
  if (j && $('#j-cron')) tCron = setInterval(() => { const el = $('#j-cron'); if (!el) return clearInterval(tCron); el.textContent = R.cronometro(R.tempoJornada(j)); }, 1000);
  $('#j-iniciar')?.addEventListener('click', () => formJornada());
  $('#j-ajustar')?.addEventListener('click', () => formJornada(j));
  $('#j-encerrar')?.addEventListener('click', () => formJornada(j, { encerrar: true }));
  $('#j-pausa')?.addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    const agora = new Date().toISOString();
    const pausas = [...(j.pausas || [])];
    if (R.emPausa(j)) pausas[pausas.length - 1] = { ...pausas.at(-1), fim: agora }; else pausas.push({ ini: agora, fim: null });
    try { await D.salvar('jornadas', { id: j.id, pausas }); await recarregar(); render(); aviso(R.emPausa({ pausas }) ? 'Jornada em pausa' : 'Jornada retomada'); }
    catch (e) { aviso(e.message, true); ev.currentTarget.disabled = false; }
  });
}
// Iniciar (sem j), ajustar/editar (j) ou encerrar (j + encerrar).
function formJornada(j = null, op = {}) {
  const fechando = !!op.encerrar || !!j?.fim;
  const vId = j?.veiculo_id || veiculoPadrao();
  const kmSug = ultimoKm(vId);
  const agoraLocal = R.paraLocal(new Date().toISOString());
  const titulo = !j ? 'Iniciar jornada' : op.encerrar ? 'Encerrar jornada' : 'Jornada';
  abrir(`<form class="pilha" novalidate data-guia="${!j ? 'jornada-ini' : op.encerrar ? 'jornada-fim' : 'jornada-edita'}"><h2>${titulo}</h2>
    ${!j || !op.encerrar ? campo('Início', `<input type="datetime-local" name="inicio" value="${j ? R.paraLocal(j.inicio) : agoraLocal}">`) : ''}
    ${selVeiculo(vId)}
    ${!j || !op.encerrar ? campo('Km no painel ao começar', `<input name="km_inicio" inputmode="numeric" placeholder="${kmSug ? 'último: ' + kmSug.toLocaleString('pt-BR') : 'km do painel'}" value="${j?.km_inicio ?? ''}">`) : ''}
    ${fechando ? `${campo('Fim', `<input type="datetime-local" name="fim" value="${j?.fim ? R.paraLocal(j.fim) : agoraLocal}">`)}
      ${campo('Km no painel ao terminar', `<input name="km_fim" inputmode="numeric" placeholder="${j?.km_inicio != null ? 'começou com ' + j.km_inicio.toLocaleString('pt-BR') : 'km do painel'}" value="${j?.km_fim ?? ''}">`)}
      <div class="metrica" id="j-resumo"></div>` : ''}
    ${j ? `<div class="campo"><span>Pausas</span><div class="pilha" id="j-pausas" style="gap:8px"></div>
      <button type="button" class="btn pequeno fantasma" id="j-add-pausa" style="margin-top:8px">+ Adicionar pausa</button>
      <div class="fraco" id="j-pausas-tot" style="margin-top:6px"></div></div>
      <div id="tags"></div>` : ''}
    ${!j ? '<div class="fraco">Esqueceu de iniciar na hora? Ajuste o início acima.</div>' : ''}
    <div class="acoes">${j?.id && !op.encerrar ? '<button type="button" class="btn perigo esq" id="apagar">Apagar</button>' : ''}<button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario" id="salvar">${!j ? 'Iniciar' : op.encerrar ? 'Encerrar' : 'Salvar'}</button></div></form>`, (d) => {
    const f = $('form', d);
    $('#cancelar', d).onclick = fechar;
    const resumo = () => {
      const el = $('#j-resumo', d); if (!el) return;
      const ini = f.inicio?.value ? R.deLocal(f.inicio.value) : j.inicio;
      const t = R.tempoJornada({ ...j, inicio: ini, fim: R.deLocal(f.fim.value) || new Date().toISOString(), pausas: lePausas().filter((p) => p.ini).map((p) => ({ ...p, fim: p.fim || R.deLocal(f.fim.value) })) });
      const ki = R.num(f.km_inicio?.value) ?? j?.km_inicio, kf = R.num(f.km_fim.value);
      el.innerHTML = `<div class="rotulo">Resumo</div><div class="valor">${R.duracaoCurta(t)}</div><div class="sub">${ki != null && kf != null ? (kf >= ki ? (kf - ki).toLocaleString('pt-BR') + ' km rodados' : 'Km final menor que o inicial') : 'informe o km final para ver os km rodados'}</div>`;
    };
    const tags = j && campoTags(d, 'jornadas', j.tags);
    // Editor de pausas: cada linha tem início e fim (fim vazio = pausa ainda em andamento, só na última).
    const caixa = $('#j-pausas', d);
    const linhaPausa = (p = {}) => {
      const el = document.createElement('div'); el.className = 'grade-2 j-pausa'; el.style.cssText = 'grid-template-columns:1fr 1fr auto;align-items:end;gap:6px';
      el.innerHTML = `<label class="campo" style="margin:0"><span>De</span><input type="time" data-p="ini" value="${p.ini ? R.horaLocal(new Date(p.ini)) : ''}"></label>
        <label class="campo" style="margin:0"><span>Até</span><input type="time" data-p="fim" value="${p.fim ? R.horaLocal(new Date(p.fim)) : ''}"></label>
        <button type="button" class="btn pequeno fantasma" data-p="tirar" aria-label="Tirar pausa">✕</button>`;
      $('[data-p="tirar"]', el).onclick = () => { el.remove(); totPausas(); resumo(); };
      el.querySelectorAll('input').forEach((i) => i.addEventListener('input', () => { totPausas(); resumo(); }));
      caixa.appendChild(el);
    };
    // Hora (HH:MM) -> data/hora completa: o dia do início da jornada; se ficar antes de "depois", vai para o dia seguinte.
    const horaEm = (hm, depois) => {
      if (!hm) return null;
      const base = new Date(depois); const [h, m] = hm.split(':').map(Number);
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m);
      if (d < base && (base - d) > 60e3) d.setDate(d.getDate() + 1);
      return d.toISOString();
    };
    const inicioAtual = () => (f.inicio?.value ? R.deLocal(f.inicio.value) : j.inicio);
    const lePausas = () => (caixa ? [...caixa.querySelectorAll('.j-pausa')].map((el) => { const ini = horaEm($('[data-p="ini"]', el).value, inicioAtual()); return { ini, fim: ini ? horaEm($('[data-p="fim"]', el).value, ini) : null }; }) : (j?.pausas || []));
    const totPausas = () => {
      const el = $('#j-pausas-tot', d); if (!el) return;
      const ps = lePausas().filter((p) => p.ini);
      el.textContent = ps.length ? `${R.duracaoCurta(ps.reduce((s, p) => s + Math.max(0, new Date(p.fim || Date.now()) - new Date(p.ini)), 0))} de pausa no total, já descontados. Deixe "Até" vazio se ainda está em pausa.` : 'Nenhuma pausa.';
    };
    if (caixa) {
      (j.pausas || []).forEach((p) => linhaPausa(p));
      $('#j-add-pausa', d).onclick = () => { linhaPausa({ ini: new Date().toISOString(), fim: new Date().toISOString() }); totPausas(); resumo(); };
      totPausas();
    }
    f.querySelectorAll('input').forEach((i) => i.addEventListener('input', resumo)); resumo();
    $('#apagar', d)?.addEventListener('click', async () => {
      if (!await confirmar('Apagar jornada?', 'A jornada será apagada e não dá para desfazer.', 'Apagar')) return;
      try { await D.excluir('jornadas', j.id); fechar(); await recarregar(); render(); aviso('Jornada apagada'); } catch (e) { aviso(e.message, true); }
    });
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const r = leForm(f);
      const reg = { ...(j?.id ? { id: j.id } : { pausas: [] }), veiculo_id: r.veiculo_id || vId || null };
      if ('inicio' in r) { if (!r.inicio) return aviso('Informe o início.', true); reg.inicio = R.deLocal(r.inicio); }
      if ('km_inicio' in r) reg.km_inicio = R.num(r.km_inicio) != null ? Math.round(R.num(r.km_inicio)) : null;
      if (j) {
        const ps = lePausas().filter((p) => p.ini || p.fim).sort((a, b) => new Date(a.ini || 0) - new Date(b.ini || 0));
        const ini = reg.inicio || j.inicio;
        for (let i = 0; i < ps.length; i++) {
          const p = ps[i];
          if (!p.ini) return aviso('Falta o início de uma pausa.', true);
          if (!p.fim && (i < ps.length - 1)) return aviso('Só a última pausa pode ficar sem fim.', true);
          if (p.fim && new Date(p.fim) <= new Date(p.ini)) return aviso('Uma pausa termina antes de começar.', true);
          if (new Date(p.ini) < new Date(ini)) return aviso('Uma pausa começa antes do início da jornada.', true);
          if (p.ini > new Date().toISOString()) return aviso('Uma pausa começa no futuro.', true);
          if (i && ps[i - 1].fim && new Date(p.ini) < new Date(ps[i - 1].fim)) return aviso('Duas pausas se sobrepõem.', true);
        }
        reg.pausas = ps;
        reg.tags = T.daJornada(tags.valores(), R.hojeLocal(new Date(ini)));
      }
      if (fechando) {
        if (!r.fim) return aviso('Informe o fim.', true);
        reg.fim = R.deLocal(r.fim);
        reg.km_fim = R.num(r.km_fim) != null ? Math.round(R.num(r.km_fim)) : null;
        const ini = reg.inicio || j.inicio, ki = reg.km_inicio !== undefined ? reg.km_inicio : j.km_inicio;
        if (new Date(reg.fim) <= new Date(ini)) return aviso('O fim precisa ser depois do início.', true);
        if (reg.km_fim != null && ki != null && reg.km_fim < ki) return aviso('O km final é menor que o inicial.', true);
        reg.pausas = (reg.pausas || []).map((p) => (p.fim ? p : { ...p, fim: reg.fim }));
        if (reg.pausas.some((p) => new Date(p.ini) >= new Date(reg.fim))) return aviso('Há pausa depois do fim da jornada.', true);
      }
      const btn = $('#salvar', d); btn.disabled = true;
      try {
        const salva = await D.salvar('jornadas', reg); fechar(); await recarregar(); render();
        if (semTags(salva)) return;
        if (!j) aviso('Jornada iniciada');
        else if (op.encerrar) { const z = E.jornadas.find((x) => x.id === j.id); aviso(`Jornada encerrada · ${R.duracaoCurta(R.tempoJornada(z || reg))}${reg.km_fim != null && (z?.km_inicio ?? null) != null ? ' · ' + (reg.km_fim - z.km_inicio) + ' km' : ''}`); }
        else aviso('Salvo');
      } catch (e) { aviso(e.message, true); btn.disabled = false; }
    };
  });
}

// ---------- cuidado com o carro ----------
const comprovantes = (caixa, despesaId = null) => campoComprovantes(caixa, { despesaId, lista: () => E.comprovantes, abrir2, fechar2, aviso, icone: I.camera,
  preparaArquivo: async (a) => (await fetch(await preparaFoto(a, 2000, true))).blob() });
// Depois de apagar a despesa: um arquivo que não sair não impede o resto.
async function tiraComprovantes(despesaId) { for (const c of E.comprovantes.filter((z) => z.despesa_id === despesaId)) await D.tirarComprovante(c).catch((e) => console.warn('comprovante', e)); }
const carro = criaCarro({ E, $, app, esc, abrir, fechar, aviso, confirmar, campo, chips, leForm, casca, recarregar, atualizaTela: () => render(), icones: I, veiculoPadrao, veiculoNome, preparaMiniatura: (a) => preparaFoto(a, 480, true), preparaFoto, comprovantes, tiraComprovantes });

// ---------- telas ----------
function telaInicio() {
  const hoje = R.hojeLocal(), mes = R.mesDe(hoje);
  const res = R.resumoMes(mes, E);
  const cons = consumosCache();
  const ultimoKml = [...E.abastecimentos].reverse().find((a) => cons[a.id]);
  const odo = R.ultimoOdometro(veiculoPadrao(), E.abastecimentos, E.despesas);
  const ultimos = todosItens().slice(0, 8);
  casca(`<div class="ini-a">
    ${cartaoJornada()}
    ${!E.veiculos.length ? `<div class="faixa">Cadastre seu carro em <a href="#ajustes">Ajustes</a> para separar os lançamentos por veículo.</div>` : ''}
    <div class="atalhos">
      ${eletricoPadrao() ? `<button class="atalho principal-a c-azul" data-novo="abast">${I.raio}<b>Recarregar</b><small>kWh, valor e km</small></button>` : `<button class="atalho principal-a c-azul" data-novo="abast">${I.bomba}<b>Abastecer</b><small>combustível, litros e km</small></button>`}
      <button class="atalho c-violeta" data-novo="corrida" data-app="99">${I.carro}<b>Corrida 99</b><small>ou Lalamove, iFood · por print</small></button>
      <button class="atalho c-ciano" data-novo="corrida" data-app="Particular">${I.pessoa}<b>Particular</b><small>horário, km e pedágio</small></button>
      <button class="atalho c-amarelo" data-novo="despesa">${I.chave}<b>Despesa</b><small>óleo, pneu, lavagem…</small></button>
      <button class="atalho largo c-ciano" data-calcular><img class="marca-calc" src="assets/tarifometro.svg" width="46" height="46" alt=""><span><b>Tarifômetro</b><small>quanto cobrar na corrida particular, com trânsito, carro e taxa do cartão</small></span></button>
      <button class="atalho largo c-azul" data-coletar>${I.coleta}<span><b>Coletar corridas</b><small></small></span></button>
      <button class="atalho largo c-violeta" data-prints>${I.camera}<span><b>Prints da 99</b><small></small></span></button>
    </div>
    <div class="faixa" id="faixa-dinheiro" hidden></div>
    ${carro.resumoInicio()}
    ${cartaoOrcamentos()}
    </div><section class="cartao ini-mes">
      <h3>${esc(nomeMes(mes))}</h3>
      <div class="grade-2 resumo-4">
        <div class="metrica"><div class="rotulo">Combustível</div><div class="valor">${O.reais(res.combustivel)}</div><div class="sub">${res.abastecimentos} abastec. · ${R.dec(res.litros, 1)} L${res.kwh ? ' · ' + R.dec(res.kwh, 0) + ' kWh' : ''}</div></div>
        <div class="metrica"><div class="rotulo">Despesas</div><div class="valor">${O.reais(res.despesas)}</div><div class="sub">manutenção, pedágio e outros</div></div>
        <div class="metrica"><div class="rotulo">Corridas lançadas</div><div class="valor">${O.reais(res.ganhos)}</div><div class="sub">${res.corridas} ${res.corridas === 1 ? 'corrida' : 'corridas'} (99 e particular)</div></div>
        <div class="metrica"><div class="rotulo">Último consumo</div><div class="valor">${ultimoKml ? R.dec(cons[ultimoKml.id].kml, 1) + ' ' + R.unidadeConsumo(ultimoKml.combustivel) : '—'}</div><div class="sub">${odo ? 'odômetro ' + odo.toLocaleString('pt-BR') + ' km' : 'informe o odômetro'}</div></div>
      </div>
    </section>
    <section class="cartao ini-ult"><div class="linha"><h3>Últimos lançamentos</h3><a class="btn pequeno fantasma" href="#historico">Ver tudo</a></div>${listaAgrupada(ultimos)}</section>`);
  app.querySelectorAll('[data-ir-carro]').forEach((li) => { li.onclick = () => { location.hash = 'carro'; }; });
  $('[data-coletar]', app).onclick = coletar;
  $('[data-prints]', app).onclick = () => { if (!lendoPrints) escolhaPrints.click(); };
  pintaColeta();
  acompanhaColeta();
  soltaColetaCortada().then(pintaColeta).catch(() => {});
}

// ---------- coleta da Uber e da 99 ----------
let tColeta = null, lendoPrints = '';
// Fica fora da tela, que pode ser refeita enquanto a pessoa escolhe as fotos.
const escolhaPrints = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true, id: 'escolha-prints' });
document.body.append(escolhaPrints);
escolhaPrints.onchange = async () => {
  const fotos = [...escolhaPrints.files]; escolhaPrints.value = '';
  if (!fotos.length || lendoPrints) return;
  const diz = (t) => { lendoPrints = t; pintaColeta(); };
  let texto, falhou = false;
  diz('Lendo os prints da 99…');
  try {
    if (D.modoLocal) throw new Error('A leitura de print só funciona com o site ligado ao banco.');
    texto = await leituraDosPrints(fotos, await D.carregarPainel(), diz);
  } catch (e) { texto = e.message; falhou = true; }
  lendoPrints = '';
  await recarregar().catch(() => {});
  if (E.aba === 'inicio' && !$('dialog[open]')) render(); else pintaColeta();
  aviso(texto, falhou);
};
// Mexe só no botão: a tela não é refeita enquanto a pessoa usa outro formulário.
function pintaColeta() {
  const b = $('[data-coletar]', app); if (!b) return;
  b.disabled = !!coletandoAqui || R.coletaAtiva(E.coleta, Date.now(), K.temExtensao());
  // No computador sem a extensão o botão também funciona, mas pede a coleta ao Chrome que tem a extensão.
  const semExt = !b.disabled && K.temPasta() && matchMedia('(pointer: fine)').matches && !K.temExtensao();
  $('small', b).textContent = O.texto(coletandoAqui || R.textoColeta(E.coleta)) + (semExt ? ' · A extensão não está neste Chrome.' : '');
  const p = $('[data-prints]', app);
  p.disabled = !!lendoPrints;
  $('small', p).textContent = O.texto(lendoPrints) || 'escolha as fotos e o dryver lança as corridas';
  const fx = $('#faixa-dinheiro', app), n = E.aConfirmar.length;
  fx.hidden = !n;
  if (n) { fx.innerHTML = `${n === 1 ? 'Uma corrida em dinheiro espera' : n + ' corridas em dinheiro esperam'} o valor que você recebeu. <a href="#">Conferir</a>`; $('a', fx).onclick = (e) => { e.preventDefault(); confereDinheiro(); }; }
}
async function coletar() {
  if (coletandoAqui) return;
  if (K.temExtensao()) return coletarAqui();
  const b = $('[data-coletar]', app); b.disabled = true; $('small', b).textContent = 'Enviando o pedido…';
  try { E.coleta = await D.pedirColeta(); aviso('Coleta pedida'); }
  catch (e) { aviso(e.message, true); E.coleta = await D.lerColeta().catch(() => E.coleta); }
  pintaColeta(); acompanhaColeta();
}
function acompanhaColeta() {
  clearTimeout(tColeta);
  if (coletandoAqui || !R.coletaAtiva(E.coleta)) return;
  tColeta = setTimeout(async () => {
    if (!document.hidden && E.usuario) {
      const antes = E.coleta?.status;
      E.coleta = await D.lerColeta().catch(() => E.coleta);
      if (E.coleta?.status !== antes && ['pronta', 'erro'].includes(E.coleta?.status)) {
        await recarregar().catch(() => {});
        if (E.aba === 'inicio' && !$('dialog[open]')) render();
      }
      if (E.coleta?.status !== antes && E.coleta?.status === 'pronta') aviso('Coleta pronta');
      if (E.coleta?.status !== antes && E.coleta?.status === 'erro') aviso('A coleta não deu certo', true);
    }
    pintaColeta(); acompanhaColeta();
  }, 10000);
}

// O PC atende o toque feito no iPhone: com a extensão, esta página procura um pedido aberto a cada 20 s
// (numa aba escondida o Chrome pode espaçar para 1 min). A trava evita que duas abas coletem juntas.
const TRAVA = 'dryver-coleta';
let tPedido = null;
function atendePedidos() {
  clearTimeout(tPedido);
  if (D.modoLocal || !K.temExtensao()) return;
  tPedido = setTimeout(async () => {
    try {
      const c = E.usuario && !coletandoAqui && await D.lerColeta();
      if (c && !coletandoAqui && R.pedidoAberto(c)) await coletarAqui(c);
    } catch { /* sem internet: tenta na próxima */ }
    atendePedidos();
  }, 20000);
}
// A página que coleta segura a trava. Se ninguém segura, a coleta foi cortada (página fechada): solta o botão.
async function soltaColetaCortada() {
  const c = E.coleta;
  if (!K.temExtensao() || coletandoAqui || c?.por !== 'extensao' || !R.coletaAtiva(c, Date.now(), true)) return;
  if ((await navigator.locks.query()).held.some((t) => t.name === TRAVA)) return;
  const agora = await D.lerColeta();
  if (coletandoAqui || agora?.status !== 'coletando' || agora.pedido_em !== c.pedido_em) { E.coleta = agora; return; }
  E.coleta = { ...agora, status: 'erro', terminado_em: new Date().toISOString(), resumo: 'a página foi fechada no meio da coleta. Toque de novo.' };
  await D.salvarDoc('coleta', E.coleta);
}

// Pasta dos prints da 99. O Chrome lembra dela, mas pode pedir para confirmar de novo.
async function pastaDosPrints() {
  if (!K.temPasta()) return null;
  const p = await K.pastaSalva();
  if (p) return (await K.liberaPasta(p).catch(() => false)) ? p : null;
  return new Promise((ok) => {
    let r = null;
    abrir(`<h2>Prints da 99</h2><p>Escolha a pasta onde ficam os prints (<b>Dryver › 99 › prints</b>). O dryver só lê as imagens dela, e só pergunta desta vez.</p>
      <div class="acoes"><button class="btn fantasma" id="x">Agora não</button><button class="btn primario" id="p">Escolher pasta</button></div>`, (d) => {
      $('#x', d).onclick = fechar;
      $('#p', d).onclick = async () => { try { r = await K.escolhePasta(); fechar(); } catch (e) { if (e.name !== 'AbortError') aviso('O Chrome não abriu essa pasta: ' + e.message, true); } };
      d.addEventListener('close', () => ok(r), { once: true });
    });
  });
}
const coletarAqui = (pedido = null) => navigator.locks.request(TRAVA, { ifAvailable: true }, (minha) => {
  if (minha) return coletaComTrava(pedido);
  if (!pedido) aviso('Já existe uma coleta em andamento.', true);
});
async function coletaComTrava(pedido) {
  const diz = (t) => { coletandoAqui = t; pintaColeta(); };
  diz('Começando…');
  const pedido_em = pedido?.pedido_em || new Date().toISOString();
  let fim;
  try {
    const pasta = pedido ? await K.pastaLiberada() : await pastaDosPrints();  // primeiro: a permissão da pasta só pode ser pedida logo depois do toque
    const emCurso = await D.lerColeta();
    if (pedido && !R.pedidoAberto(emCurso)) return;
    // Com a trava na mão, um 'coletando' da extensão só pode ser de uma página que fechou no meio.
    if (R.coletaAtiva(emCurso, Date.now(), true) && emCurso.por !== 'extensao') { E.coleta = emCurso; aviso('Já existe uma coleta em andamento.', true); return; }
    await D.salvarDoc('coleta', { status: 'coletando', pedido_em, por: 'extensao' });
    const partes = [], erros = [];
    try { partes.push(await coletaUber(diz)); } catch (e) { erros.push(e.message); }
    if (pasta) { try { const t = await coletaPrints(pasta, diz); if (t) partes.push(t); } catch (e) { erros.push('Prints da 99: ' + e.message); } }
    else if (K.temPasta()) partes.push('prints da 99 não lidos');
    fim = { status: erros.length ? 'erro' : 'pronta', resumo: [...partes, ...erros].join(' · ') };
  } catch (e) { fim = { status: 'erro', resumo: e.message }; }
  finally {
    if (fim) { E.coleta = { ...fim, pedido_em, terminado_em: new Date().toISOString(), por: 'extensao' }; await D.salvarDoc('coleta', E.coleta).catch(() => {}); }
    coletandoAqui = '';
    await recarregar().catch(() => {});
    if (E.aba === 'inicio' && !$('dialog[open]')) render(); else pintaColeta();
    acompanhaColeta();
  }
  if (!fim) return;
  aviso(fim.status === 'erro' ? 'A coleta não foi completa' : 'Coleta pronta', fim.status === 'erro');
  if (!pedido && E.aConfirmar.length && !$('dialog[open]')) confereDinheiro();
}
async function coletaUber(diz) {
  diz('Abrindo a Uber…');
  const linhas = C.lePainel(await D.carregarPainel()).corridas, uber = linhas.filter((l) => String(l.id).startsWith('u_') && l.app === 'Uber');
  const conhecidas = uber.map((l) => l.id.slice(2)), ultima = uber.reduce((m, l) => (l.data > m ? l.data : m), '');
  const r = await K.lerUber({ semanas: K.semanas(ultima, R.hojeLocal()), conhecidas }, diz);
  const novas = K.linhasNovas(r, conhecidas).map((l) => (l.pagamento === 'Dinheiro' ? { ...l, a_confirmar: true } : l));
  if (novas.length) await D.gravarColetadas(novas);
  if (r.parou) throw new Error(`Uber: entraram ${novas.length}, mas ela parou de responder. ${K.textoErro(r.parou)}`);
  const n = novas.length, total = novas.reduce((s, l) => s + l.recebido, 0);
  return (n ? `Uber: ${n} ${n === 1 ? 'corrida nova' : 'corridas novas'}, ${R.reais(total)}` : 'Uber: nada novo') + (r.faltaram ? ` (faltam ${r.faltaram}, toque de novo mais tarde)` : '');
}
async function coletaPrints(pasta, diz) {
  const painel = await D.carregarPainel();
  const lidos = painel.find((x) => x.colecao === 'doc' && x.id === 'coleta_prints')?.dados?.lidos || [];
  const arquivos = await K.printsNovos(pasta, lidos);
  if (!arquivos.length) return '99: nenhum print novo';
  return leituraDosPrints(arquivos, painel, diz, async (nomes) => { lidos.push(...nomes); await D.salvarDoc('coleta_prints', { lidos }); });
}
// Lê os prints e lança as corridas que ainda não existem (mesmo dia e hora de início).
async function leituraDosPrints(arquivos, painel, diz, lido) {
  const no99 = new Set(C.lePainel(painel.filter((x) => x.colecao === 'doc' || x.id.startsWith('corridas_arquivo#'))).corridas.filter((l) => l.app === '99').map((l) => l.data + '|' + l.inicio));
  let novas = 0, repetidas = 0, vazios = 0;
  // Prints seguidos podem ser da mesma corrida: vão juntos, até 20 pedaços por leitura.
  const lotes = [];
  for (const a of arquivos) {
    const p = await preparaPrint(a), ult = lotes.at(-1);
    if (p.length > 20) throw new Error(`${a.name} é comprido demais.`);
    if (ult && ult.partes.length + p.length <= 20) { ult.nomes.push(a.name); ult.partes.push(...p); } else lotes.push({ nomes: [a.name], partes: p });
  }
  for (const [i, l] of lotes.entries()) {
    diz(`Lendo os prints da 99${lotes.length > 1 ? ` (${i + 1} de ${lotes.length})` : ''}…`);
    const cs = corridasLidas(await D.lerPrints('99', l.partes, R.hojeLocal()));
    if (!cs.length) vazios += l.nomes.length;
    for (const c of cs) {
      if (jaLancada(c, '99') || no99.has(c.data + '|' + c.inicio)) { repetidas++; continue; }
      const nova = corridaDoPrint(c, '99', veiculoPadrao()), salva = await D.salvar('corridas', nova);
      E.corridas.push({ ...nova, ...salva }); novas++;
    }
    await lido?.(l.nomes);
  }
  const partes = [novas ? novas + (novas === 1 ? ' corrida nova' : ' corridas novas') : 'nada novo'];
  if (repetidas) partes.push(repetidas === 1 ? '1 já estava lançada' : `${repetidas} já estavam lançadas`);
  if (vazios) partes.push(`não achei corrida em ${vazios} ${vazios === 1 ? 'print' : 'prints'}`);
  return '99: ' + partes.join(', ');
}
// Corridas em dinheiro: o app não sabe quanto o passageiro entregou.
function confereDinheiro() {
  const l = E.aConfirmar;
  abrir(`<form class="pilha" novalidate data-guia="dinheiro"><h2>Quanto você recebeu?</h2><p class="fraco">O que passar do valor do app entra como gorjeta.</p>
    ${l.map((c, i) => `<div><b>${esc(dataCurta(c.data))} às ${esc(c.inicio)}</b> · no app ${R.reais(c.dinheiro_app)}<div class="grade-2">
      ${campo('Recebido', `<input name="v${i}" data-moeda inputmode="numeric" value="${R.dec(c.pago_usuario, 2)}">`)}${campo('Como', `<select name="p${i}">${opcoes(['Dinheiro', 'Pix'], 'Dinheiro')}</select>`)}</div></div>`).join('')}
    <div class="acoes"><button type="button" class="btn fantasma" id="x">Depois</button><button class="btn primario">Salvar</button></div></form>`, (d) => {
    $('#x', d).onclick = fechar;
    $('form', d).onsubmit = async (e) => {
      e.preventDefault(); const f = e.target, bt = $('button.primario', f);
      const certas = l.map((c, i) => { const v = R.num(f['v' + i].value); return v == null ? null : { ...K.recebeu(c, v, f['p' + i].value), a_confirmar: false }; });
      if (certas.includes(null)) return aviso('Informe o valor recebido em todas.', true);
      bt.disabled = true;
      try { await D.gravarColetadas(certas); fechar(); await recarregar(); render(); aviso('Valores salvos'); }
      catch (x) { aviso(x.message, true); bt.disabled = false; }
    };
  });
}

function telaHistorico() {
  const meses = [...new Set([R.mesDe(R.hojeLocal()), ...todosItens().map((i) => R.mesDe(i.data))])].sort().reverse();
  const tags = T.usadas(todosItens().map((i) => i.x.tags)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!tags.includes(E.filtroTag)) E.filtroTag = '';
  const itens = todosItens().filter((i) => (!E.filtroTag || i.x.tags?.includes(E.filtroTag)) && (E.filtroTipo === 'tudo' || i.t === E.filtroTipo) && (E.filtroMes === 'todos' || R.mesDe(i.data) === E.filtroMes));
  const tot = (t) => itens.filter((i) => i.t === t && i.t !== 'jornada').reduce((s, i) => s + i.valor, 0);
  casca(`
    <div class="filtros">
      <select id="f-mes"><option value="todos">Todos os meses</option>${meses.map((m) => `<option value="${m}" ${m === E.filtroMes ? 'selected' : ''}>${esc(nomeMes(m))}</option>`).join('')}</select>
      <select id="f-tipo">${[['tudo', 'Tudo'], ['abast', 'Abastecimentos'], ['corrida', 'Corridas'], ['despesa', 'Despesas'], ['jornada', 'Jornadas']].map(([k, n]) => `<option value="${k}" ${k === E.filtroTipo ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${tags.length ? `<select id="f-tag" aria-label="Tag"><option value="">Todas as tags</option>${opcoes(tags, E.filtroTag)}</select>` : ''}
    </div>
    <div class="grade-3 hist-tot">
      <div class="metrica"><div class="rotulo">Combustível</div><div class="valor">${O.reais(tot('abast'))}</div></div>
      <div class="metrica"><div class="rotulo">Despesas</div><div class="valor">${O.reais(tot('despesa'))}</div></div>
      <div class="metrica"><div class="rotulo">Corridas</div><div class="valor">${O.reais(tot('corrida'))}</div></div>
    </div>
    ${E.filtroTipo === 'tudo' || E.filtroTipo === 'corrida' ? cartaoReal() + cartaoOrcTags() : ''}
    <section class="cartao hist-lista">${listaAgrupada(itens)}</section>`);
  $('#f-mes').onchange = (e) => { E.filtroMes = e.target.value; render(); };
  $('#f-tipo').onchange = (e) => { E.filtroTipo = e.target.value; render(); };
  $('#f-tag')?.addEventListener('change', (e) => { E.filtroTag = e.target.value; render(); });
}

function telaAjustes() {
  const tema = temaSalvo();
  const usos = (nome) => E.abastecimentos.filter((a) => (a.posto || '').toLowerCase() === nome.toLowerCase()).length;
  const soHist = R.postosDoHistorico(E.abastecimentos, E.postos);
  casca(`
    <section class="cartao"><div class="linha"><h2>Veículos</h2><button class="btn pequeno" id="novo-veiculo">${I.mais} Adicionar</button></div>
      ${E.veiculos.length ? `<ul class="lista">${E.veiculos.map((v) => `<li data-v="${v.id}"><div class="ic abast">${v.motor === 'Elétrico' ? I.raio : I.carro}</div><div class="det"><div class="t">${esc(v.nome)}</div><div class="o">${esc([v.placa, v.motor && v.motor !== 'Flex' ? v.motor : '', v.motor === 'Elétrico' ? '' : v.combustivel_padrao, v.ativo === false ? 'inativo' : ''].filter(Boolean).join(' · ')) || '&nbsp;'}</div></div><div></div></li>`).join('')}</ul>` : '<p class="vazio">Nenhum veículo cadastrado.</p>'}
    </section>
    <section class="cartao pilha"><h2>Aparência</h2>
      <p class="mudo">No sol forte, o tema claro fica mais fácil de ler. Também dá para trocar pelo botão de sol/lua no topo.</p>
      ${chips('tema', TEMAS.map(([, n]) => n), (TEMAS.find(([k]) => k === tema) || TEMAS[0])[1])}
    </section>
    <section class="cartao"><div class="linha"><h2>Postos</h2>${E.postosAtivo ? `<button class="btn pequeno" id="novo-posto">${I.mais} Adicionar</button>` : ''}</div>
      ${E.postosAtivo ? '' : '<div class="faixa">Para cadastrar postos, rode o arquivo <b>banco/004-postos-e-eletricos.sql</b> no SQL Editor do Supabase.</div>'}
      ${E.postos.length ? `<ul class="lista">${E.postos.map((p) => `<li data-posto="${p.id}"><div class="ic abast">${I.bomba}</div><div class="det"><div class="t">${esc(p.nome)}</div><div class="o">${esc([p.razao_social && p.razao_social !== p.nome ? p.razao_social : '', p.endereco, p.lat == null ? 'sem local no mapa' : ''].filter(Boolean).join(' · ')) || '&nbsp;'}</div>${etiquetas(p.tags)}</div><div class="tot"><small>${usos(p.nome)}×</small></div></li>`).join('')}</ul>` : ''}
      ${soHist.length ? `<div class="dia-sep">Só no histórico (toque para cadastrar)</div><ul class="lista">${soHist.map((p, i) => `<li data-hist="${i}"><div class="ic">${I.bomba}</div><div class="det"><div class="t">${esc(p.nome)}</div><div class="o">${p.vezes}× · último em ${esc(dataCurta(p.ultima))}${p.lat != null ? ' · com local' : ''}</div></div><div></div></li>`).join('')}</ul>` : ''}
      ${!E.postos.length && !soHist.length ? '<p class="vazio">Nenhum posto ainda.</p>' : ''}
    </section>
    <section class="cartao"><h2>Lugares salvos</h2>
      ${E.lugares.length ? `<ul class="lista">${E.lugares.map((l) => `<li data-lugar="${esc(l.id)}"><div class="ic corrida">${I.pino}</div><div class="det"><div class="t">${esc(l.nome)}</div><div class="o">${esc(l.endereco) || '&nbsp;'}</div>${etiquetas(l.tags)}</div><div></div></li>`).join('')}</ul>` : '<p class="mudo">Nenhum ainda. No Tarifômetro, busque a rota e toque em "Salvar um lugar com nome", embaixo do mapa.</p>'}
    </section>
    <section class="cartao pilha" id="avisos"><h2>Avisos</h2><p class="mudo">Conferindo…</p></section>
    <section class="cartao pilha"><h2>Conta</h2>
      <p class="mudo">${D.modoLocal ? 'Modo local: os dados ficam só neste aparelho até o site ser ligado ao banco.' : 'Entrou como ' + esc(E.usuario?.email)}</p>
      ${D.modoLocal ? '' : '<div class="grade-2"><button class="btn" id="trocar-senha">Trocar senha</button><button class="btn perigo" id="sair">Sair</button></div>'}
    </section>
    <section class="cartao pilha"><h2>Explicações das telas</h2>
      <label class="chave"><span>Mostrar os balões no primeiro acesso de cada tela</span><input type="checkbox" id="tut-liga" ${tutorial.ligado() ? 'checked' : ''}></label>
      <button class="btn largo" id="tut-tudo">Ver tudo de novo</button>
      <p class="mudo">Para rever uma tela só, toque no <b>?</b> dela.</p>
    </section>
    <section class="cartao"><h2>Instalar no iPhone</h2>
      <p class="mudo">No Safari, toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>. O dryver abre como um app, em tela cheia.</p>
    </section>`);
  cartaoAvisos();
  $('#novo-veiculo').onclick = () => formVeiculo();
  $('#tut-liga').onchange = (e) => { tutorial.liga(e.target.checked); aviso(e.target.checked ? 'Explicações ligadas' : 'Explicações desligadas. O ? continua funcionando.'); };
  $('#tut-tudo').onclick = () => { tutorial.recomeca(); $('#tut-liga').checked = true; aviso('Pronto. Cada tela vai se explicar de novo.'); confereGuia(); };
  app.querySelectorAll('[data-lugar]').forEach((li) => { li.onclick = () => formLugar(E.lugares.find((l) => l.id === li.dataset.lugar)); });
  app.querySelectorAll('[data-v]').forEach((li) => { li.onclick = () => formVeiculo(E.veiculos.find((v) => v.id === li.dataset.v)); });
  app.querySelectorAll('input[name=tema]').forEach((i) => i.addEventListener('change', () => { aplicaTema(TEMAS.find(([, n]) => n === i.value)[0]); render(); }));
  $('#novo-posto')?.addEventListener('click', () => formPosto());
  app.querySelectorAll('[data-posto]').forEach((li) => { li.onclick = () => formPosto(E.postos.find((p) => p.id === li.dataset.posto)); });
  app.querySelectorAll('[data-hist]').forEach((li) => {
    li.onclick = () => {
      const h = soHist[+li.dataset.hist];
      if (!E.postosAtivo) return aviso('Rode o SQL 004 no Supabase para cadastrar postos.', true);
      formPosto({ nome: h.nome, lat: h.lat, lng: h.lng });
    };
  });
  $('#sair')?.addEventListener('click', async () => { await D.sair(); location.reload(); });
  $('#trocar-senha')?.addEventListener('click', formSenha);
}

async function cartaoAvisos() {
  const c = $('#avisos', app), e = await A.estado(); if (!c.isConnected) return;
  c.innerHTML = `<h2>Avisos</h2><p class="mudo">${esc(e.texto)}</p>${!e.pode ? '' : e.ligado ? '<div class="grade-2"><button class="btn" data-a="testa">Testar</button><button class="btn" data-a="desliga">Desligar</button></div>' : '<button class="btn primario largo" data-a="liga">Ligar avisos</button>'}`;
  c.querySelectorAll('[data-a]').forEach((b) => { b.onclick = async () => {
    b.disabled = true;
    try { await A[b.dataset.a](); aviso({ liga: 'Avisos ligados', testa: 'Aviso de teste enviado', desliga: 'Avisos desligados' }[b.dataset.a]); } catch (z) { aviso(z.message, true); }
    if (c.isConnected) cartaoAvisos();
  }; });
}

// ---------- postos pelo mapa (OpenStreetMap, gratuito, sem chave) ----------
// Duas fontes ao mesmo tempo: Overpass (às vezes fica lotado) e Nominatim. Vale a que responder.
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function buscaOverpass(lat, lng, amenity, raio) {
  const q = `[out:json][timeout:8];(node(around:${raio},${lat},${lng})[amenity=${amenity}];way(around:${raio},${lat},${lng})[amenity=${amenity}];);out center tags;`;
  return Promise.any(OVERPASS.map(async (url) => {
    const r = await D.comPrazo(fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), 9000);
    if (!r.ok) throw new Error('Overpass ' + r.status);
    return R.postosOsm(await r.json(), lat, lng);
  }));
}
async function buscaNominatim(lat, lng, amenity, raio) {
  const d = raio / 111000 * 1.3;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=15&bounded=1&q=${encodeURIComponent('[' + amenity + ']')}&viewbox=${lng - d},${lat + d},${lng + d},${lat - d}&accept-language=pt-BR`;
  const r = await D.comPrazo(fetch(url), 9000);
  if (!r.ok) throw new Error('Nominatim ' + r.status);
  return R.postosNominatim(await r.json(), lat, lng).filter((p) => p.distancia <= raio * 1.5);
}
async function buscaPostosOsm(lat, lng, amenity = 'fuel', raio = 400) {
  const rs = await Promise.allSettled([buscaOverpass(lat, lng, amenity, raio), buscaNominatim(lat, lng, amenity, raio)]);
  if (rs.every((x) => x.status === 'rejected')) throw new Error('Mapa indisponível');
  return R.juntaPostos(...rs.map((x) => (x.status === 'fulfilled' ? x.value : []))).sort((a, b) => a.distancia - b.distancia);
}
async function enderecoDoPonto(lat, lng) {
  const r = await D.comPrazo(fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=pt-BR&lat=${lat}&lon=${lng}`), 6000);
  if (!r.ok) throw new Error('Endereço indisponível');
  const j = await r.json();
  return R.enderecoCurto(j.address) || j.display_name || null;
}
// GPS: tenta o preciso; se demorar (sob a cobertura do posto é comum), aceita o aproximado.
const gpsUmaVez = (opc) => new Promise((ok, erro) => navigator.geolocation.getCurrentPosition(
  (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: Math.round(p.coords.accuracy) }), erro, opc));
const pegaGps = async () => {
  if (!navigator.geolocation) throw Object.assign(new Error('Este aparelho não informa a localização.'), { code: 0 });
  try { return await gpsUmaVez({ enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }); }
  catch (e) {
    if (e?.code === 1) throw e;
    return gpsUmaVez({ enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }
};
const erroGps = (e) => (e?.code === 1 ? 'Localização negada para o site. No iPhone: Ajustes › Privacidade e Segurança › Serviços de Localização › Sites do Safari › "Durante o Uso" (e, no Safari, aA › Ajustes do Site › Localização › Permitir).'
  : e?.code === 0 ? e.message
  : e?.code === 3 ? 'O GPS demorou demais para responder. Toque no pino de novo.'
  : 'O aparelho não conseguiu achar a localização (GPS desligado ou sem sinal). Toque no pino de novo.');
// Raio da busca: no mínimo 400 m, maior quando o GPS está impreciso (até 1,5 km).
const raioBusca = (precisao) => Math.min(1500, Math.max(400, (precisao || 0) + 200));

// Garante que o posto escolhido está no cadastro; aprende a posição dele quando ainda não tem.
async function garantirPosto(nome, local, extra) {
  if (!E.postosAtivo || !nome) return null;
  try {
    const k = nome.toLowerCase(), cnpj = R.soDigitos(extra?.cnpj);
    let p = E.postos.find((x) => x.nome.toLowerCase() === k) || (cnpj ? E.postos.find((x) => R.soDigitos(x.cnpj) === cnpj) : null);
    const bom = local && local.lat != null && (local.precisao == null || local.precisao <= 150);
    if (p) {
      const upd = {};
      if (p.lat == null && bom) Object.assign(upd, { lat: local.lat, lng: local.lng });
      if (extra) for (const c of ['cnpj', 'razao_social', 'nome_fantasia', 'endereco']) if (!p[c] && extra[c]) upd[c] = extra[c];
      if (Object.keys(upd).length) p = await D.salvar('postos', { id: p.id, ...upd });
      return p.id;
    }
    const novoP = { nome, ...(bom ? { lat: local.lat, lng: local.lng } : {}), ...(extra || {}) };
    if (bom && !novoP.endereco) novoP.endereco = await enderecoDoPonto(local.lat, local.lng).catch(() => null);
    p = await D.salvar('postos', novoP);
    E.postos.push(p);
    return p.id;
  } catch (e) { console.warn('posto', e); return null; }
}

// ---------- fotos ----------
// Reduz a foto (no máximo 1600 px) antes de enviar: mais rápido e mais barato.
async function preparaFoto(arquivo, lado = 1600, inteira = false) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir a foto.')); i.src = url; });
    const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const u = c.toDataURL('image/jpeg', 0.85); return inteira ? u : u.split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
const FOTOS = [['hodometro', 'Hodômetro'], ['bomba', 'Bomba'], ['nota', 'Nota fiscal']];
// Print de tela comprido (rolado): corta em pedaços legíveis em vez de encolher tudo.
async function preparaPrint(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir o print.')); i.src = url; });
    const W = img.naturalWidth, H = img.naturalHeight;
    const w = Math.min(1000, W), k = w / W, alto = Math.round(w * 1.9), sobra = 60;
    const partes = [];
    for (let y = 0; y < H * k; y += alto - sobra) {
      const h = Math.min(alto, Math.round(H * k - y));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, y / k, W, h / k, 0, 0, w, h);
      partes.push({ data: c.toDataURL('image/jpeg', 0.8).split(',')[1], media_type: 'image/jpeg' });
      if (y + h >= H * k) break;
    }
    return partes;
  } finally { URL.revokeObjectURL(url); }
}

const corridaDoPrint = (c, appNome, veiculo_id) => {
  const minutos = c.minutos ?? (c.inicio && c.fim ? ((R.num(c.fim.slice(0, 2)) * 60 + R.num(c.fim.slice(3))) - (R.num(c.inicio.slice(0, 2)) * 60 + R.num(c.inicio.slice(3))) + 1440) % 1440 : null);
  return {
    app: appNome, data: c.data, inicio: c.inicio, minutos: minutos != null ? Math.round(minutos) : null,
    fim: c.fim || (minutos != null ? R.somaHora(c.inicio, minutos) : null), km: c.km ?? null, valor: c.valor,
    gorjeta: c.gorjeta || 0, pago_usuario: c.pago_usuario ?? null, pagamento: c.pagamento || 'Pelo app', tipo: c.categoria || null,
    veiculo_id, obs: 'lido do print', tags: T.daCorrida([], { ...c, tipo: c.categoria }),
  };
};
const jaLancada = (c, appNome) => E.corridas.some((z) => z.app === appNome && z.data === c.data && String(z.inicio).slice(0, 5) === c.inicio);
const corridasLidas = (l) => (l.corridas || []).filter((c) => c.data && /^\d{2}:\d{2}$/.test(c.inicio || '') && c.valor != null);

// ---------- formulários ----------
function escolherNovo() {
  abrir(`<h2>Novo lançamento</h2><div class="atalhos" style="margin:0">
      <button class="atalho principal-a c-azul" data-n="abast">${I.bomba}<b>Abastecer</b></button>
      <button class="atalho c-violeta" data-n="corrida" data-app="99">${I.carro}<b>Corrida 99</b></button>
      <button class="atalho c-ciano" data-n="corrida" data-app="Particular">${I.pessoa}<b>Particular</b></button>
      <button class="atalho c-amarelo" data-n="despesa">${I.chave}<b>Despesa</b></button>
      <button class="atalho largo c-ciano" data-calcular><img class="marca-calc" src="assets/tarifometro.svg" width="46" height="46" alt=""><span><b>Tarifômetro</b><small>quanto cobrar na corrida particular</small></span></button></div>
    <div class="acoes"><button class="btn fantasma" id="x">Fechar</button></div>`, (d) => {
    $('#x', d).onclick = fechar;
    $('[data-calcular]', d).onclick = () => formCalculo();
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
  ({ abast: formAbast, corrida: formCorrida, despesa: formDespesa, jornada: formJornada })[t](x);
}
function rodape(x) {
  return `<div class="acoes">${x?.id ? '<button type="button" class="btn perigo esq" id="apagar">Apagar</button>' : ''}<button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario" id="salvar">Salvar</button></div>`;
}
function ligarRodape(d, t, x, montarRegistro, depois = null) {
  $('#cancelar', d).onclick = fechar;
  ligarPagamento($('form', d));
  $('#apagar', d)?.addEventListener('click', async () => {
    if (!await confirmar('Apagar lançamento?', 'Este lançamento será apagado e não dá para desfazer.', 'Apagar')) return;
    try { await D.excluir(TIPOS[t].tabela, x.id); if (t === 'despesa') await tiraComprovantes(x.id); await recarregar(); render(); aviso('Apagado'); } catch (e) { aviso(e.message, true); }
  });
  $('form', d).onsubmit = async (ev) => {
    ev.preventDefault();
    const btn = $('#salvar', d); btn.disabled = true;
    try {
      const reg = await montarRegistro(leForm(ev.target));
      if (!reg) { btn.disabled = false; return; }
      if (x?.id) reg.id = x.id;
      const salvo = await D.salvar(TIPOS[t].tabela, reg);
      const semVinculo = depois ? await depois(salvo).then((r) => (typeof r === 'string' ? r : false), () => true) : false;
      fechar(); await recarregar(); render();
      let msg = x?.id ? 'Alterado' : 'Salvo';
      if (t === 'abast') { const c = consumosCache()[salvo.id]; if (c) msg += ` · ${R.dec(c.kml, 1)} ${R.unidadeConsumo(salvo.combustivel)}`; }
      if (typeof semVinculo === 'string') aviso(semVinculo, true);
      else if (semVinculo) aviso('Corrida salva, mas o orçamento não foi atualizado. Apague-o na tela inicial.', true);
      else if (t === 'corrida' && salvo._perdidas?.length) aviso('Corrida salva, mas o banco não guardou: ' + salvo._perdidas.join(', ') + '. Falta rodar os arquivos 008 a 011 da pasta banco no Supabase.', true);
      else if (salvo._perdidas?.includes('tags')) aviso('Salvo, mas sem as tags. Falta rodar o arquivo banco/011-tags.sql no Supabase.', true);
      else aviso(msg);
    } catch (e) { console.error(e); aviso(e.message || 'Não foi possível salvar.', true); btn.disabled = false; }
  };
}

// Preços digitados na hora (valem só para o dia) para comparar etanol e gasolina.
function precosDoDia() {
  try { const p = JSON.parse(localStorage.getItem('driver-precos') || '{}'); return p.data === R.hojeLocal() ? p : {}; } catch { return {}; }
}
function guardaPreco(tipo, valor) {
  try { const p = precosDoDia(); p.data = R.hojeLocal(); p[tipo] = valor; localStorage.setItem('driver-precos', JSON.stringify(p)); } catch { /* sem espaço */ }
}

function formAbast(x = null, op = {}) {
  const vId = op.vId || x?.veiculo_id || veiculoPadrao();
  const v = E.veiculos.find((k) => k.id === vId);
  const motor = v?.motor || 'Flex';
  const soEletrico = motor === 'Elétrico';
  const podeTrocar = !x && R.recarrega(motor) && !soEletrico;
  const rec = (op.modo || (x ? (R.ehEletrico(x.combustivel) ? 'recarga' : 'comb') : (soEletrico ? 'recarga' : 'comb'))) === 'recarga';
  const doTipo = E.abastecimentos.filter((a) => R.ehEletrico(a.combustivel) === rec);
  const ultimo = [...doTipo].reverse().find((a) => !vId || a.veiculo_id === vId);
  const comb = rec ? R.ELETRICO : (x?.combustivel || ultimo?.combustivel || v?.combustivel_padrao || 'Etanol');
  const meusPostos = rec ? [] : R.postosFrequentes(doTipo, E.postos, 8);
  const nomesPostos = [...new Set([...(rec ? ['Casa'] : E.postos.map((p) => p.nome)), ...doTipo.map((a) => a.posto).filter(Boolean)])].sort();
  const odoAnt = R.ultimoOdometro(vId, [...E.abastecimentos.filter((a) => a.id !== x?.id), ...odoJornadas()], E.despesas);
  const fotos = rec ? FOTOS.filter(([k]) => k !== 'bomba') : FOTOS;
  const titulo = x ? (rec ? 'Editar recarga' : 'Editar abastecimento') : (rec ? 'Recarga' : 'Abastecimento');
  // Combustível indicado: preço de hoje (digitado) ou o último pago, e o km/L do próprio carro.
  const hoje = R.hojeLocal();
  const ultPrecos = R.ultimosPrecos(E.abastecimentos, hoje, 120);
  const pd = precosDoDia();
  const precoIni = (t) => pd[t] ?? (ultPrecos[t] ? R.dec(ultPrecos[t].preco, 2) : '');
  let rend = R.rendimentos(E.abastecimentos, vId, hoje);
  if (!rend.etanol && !rend.gasolina) rend = R.rendimentos(E.abastecimentos, null, hoje);
  const mostraIndica = !rec && !x && motor !== 'Diesel' && motor !== 'Gasolina';
  abrir(`<form class="pilha" novalidate data-guia="${rec ? 'recarga' : 'abast'}"><h2>${titulo}</h2>
    ${podeTrocar ? `<div class="seg"><button type="button" data-modo="comb" class="${rec ? '' : 'ativo'}">${I.bomba} Combustível</button><button type="button" data-modo="recarga" class="${rec ? 'ativo' : ''}">${I.raio} Recarga</button></div>` : ''}
    ${mostraIndica ? `<div class="indica" id="indica">
      <div class="indica-topo"><span>Combustível indicado</span><b id="ind-res">—</b></div>
      <div class="grade-2">${campo('Etanol na bomba R$/L', `<input name="pr_etanol" inputmode="numeric" data-moeda value="${esc(precoIni('etanol'))}">`)}${campo('Gasolina na bomba R$/L', `<input name="pr_gasolina" inputmode="numeric" data-moeda value="${esc(precoIni('gasolina'))}">`)}</div>
      <div class="fraco" id="ind-det"></div>
      <button type="button" class="btn pequeno" id="ind-usar" hidden></button>
    </div>` : ''}
    <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${x?.data || hoje}">`)}${campo('Hora', `<input type="time" name="hora" value="${x?.hora || R.horaLocal()}">`)}</div>
    ${selVeiculo(vId)}
    <div class="fotos"><span>Preencher por foto</span><div class="fotos-bts" style="grid-template-columns:repeat(${fotos.length},1fr)">${fotos.map(([k, n]) => `<label class="btn pequeno">${I.camera}${n}<input type="file" accept="image/*" capture="environment" data-foto="${k}" hidden></label>`).join('')}</div><div class="dica" id="dica-foto"></div></div>
    ${rec ? `<input type="hidden" name="combustivel" value="${R.ELETRICO}">` : campo('Combustível', chips('combustivel', R.COMBUSTIVEIS, R.COMBUSTIVEIS.includes(comb) ? comb : 'Etanol'))}
    ${campo('Odômetro (km)', `<input name="odometro" inputmode="numeric" placeholder="${odoAnt ? 'último: ' + odoAnt.toLocaleString('pt-BR') : 'km do painel'}" value="${x?.odometro ?? ''}">`)}
    <div class="dica" id="dica-odo"></div>
    <div class="grade-3">
      ${campo(rec ? 'R$/kWh' : 'Preço/L', `<input name="preco_litro" inputmode="numeric" data-moeda value="${x?.preco_litro != null ? R.dec(x.preco_litro, 2) : ''}">`)}
      ${campo(rec ? 'kWh' : 'Litros', `<input name="litros" inputmode="decimal" value="${x?.litros != null ? R.dec(x.litros, 2) : ''}">`)}
      ${campo('Total R$', `<input name="valor" inputmode="numeric" data-moeda value="${x?.valor != null ? R.dec(Number(x.valor) + (Number(x.desconto) || 0), 2) : ''}">`)}
    </div>
    <div class="fraco">Preencha dois dos três; o terceiro é calculado.${rec ? ' Recarga em casa: use o preço do kWh da conta de luz.' : ''}</div>
    <div class="grade-2">${campo('Desconto R$', `<input name="desconto" inputmode="numeric" data-moeda placeholder="0,00" value="${Number(x?.desconto) > 0 ? R.dec(x.desconto, 2) : ''}">`)}<div class="campo"><span>Valor pago</span><div class="fraco" id="pago" style="padding:10px 0;font-weight:600">—</div></div></div>
    <label class="chave"><span>${rec ? 'Carga completa (100%)' : 'Tanque cheio'}</span><input type="checkbox" name="tanque_cheio" ${x ? (x.tanque_cheio ? 'checked' : '') : 'checked'}></label>
    <label class="campo"><span>${rec ? 'Local da recarga' : 'Posto'}</span><div class="com-botao"><input name="posto" list="postos" autocomplete="off" value="${esc(x?.posto || '')}"><button type="button" class="btn" id="localizar" aria-label="Achar ${rec ? 'o eletroposto' : 'o posto'} pela localização">${I.pino}</button></div><datalist id="postos">${nomesPostos.map((p) => `<option value="${esc(p)}">`).join('')}</datalist></label>
    <div class="dica" id="dica-posto"></div><div class="chips" id="sug-postos">${rec ? '<button type="button" class="btn pequeno" data-p="Casa">Casa</button>' : ''}</div>
    <div class="posto-info" id="posto-info"></div>
    ${!rec && meusPostos.length ? `<div class="campo"><span>Seus postos</span><div class="chips" id="meus-postos">${meusPostos.map((p) => `<button type="button" class="btn pequeno fantasma" data-p="${esc(p.nome)}">${esc(p.nome)}</button>`).join('')}</div></div>` : ''}
    ${campoPagamento(['Pix', 'Débito', 'Crédito', 'Dinheiro', 'Crédito + Dinheiro'], x?.pagamento)}
    <div id="tags"></div>
    <details class="mais" ${x?.obs ? 'open' : ''}><summary>Mais detalhes</summary><div class="pilha">
      ${campo('Observação', `<textarea name="obs">${esc(x?.obs || '')}</textarea>`)}
    </div></details>
    ${rodape(x)}</form>`, (d) => {
    const f = $('form', d);
    d.querySelectorAll('[data-modo]').forEach((b) => { b.onclick = () => formAbast(null, { vId: f.veiculo_id?.value || vId, modo: b.dataset.modo }); });
    f.veiculo_id?.addEventListener('change', () => {
      const nv = E.veiculos.find((k) => k.id === f.veiculo_id.value);
      if (!x && (nv?.motor || 'Flex') !== motor) formAbast(null, { vId: nv.id });
    });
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
    const mostraPago = () => {
      const c = R.completaAbastecimento({ preco_litro: f.preco_litro.value, litros: f.litros.value, valor: f.valor.value });
      const desc = R.num(f.desconto.value) || 0;
      $('#pago', d).textContent = c.valor == null ? '—' : R.reais(Math.max(0, c.valor - desc)) + (desc ? ` (R$ ${R.dec(desc, 2)} de desconto)` : '');
    };
    ['preco_litro', 'litros', 'valor', 'desconto'].forEach((n) => f[n].addEventListener('input', () => setTimeout(mostraPago)));
    mostraPago();
    f.odometro.addEventListener('input', () => {
      const o = R.num(f.odometro.value);
      $('#dica-odo', d).textContent = o && odoAnt ? (o > odoAnt ? `+${(o - odoAnt).toLocaleString('pt-BR')} km desde o último registro` : 'Menor que o último odômetro registrado') : '';
    });

    // ----- combustível indicado -----
    const tipoSel = () => R.tipoComb(f.querySelector('input[name=combustivel]:checked')?.value || f.combustivel?.value);
    const indica = () => {
      if (!mostraIndica) return;
      const res = R.indicarCombustivel(f.pr_etanol.value, f.pr_gasolina.value, rend);
      const out = $('#ind-res', d), det = $('#ind-det', d), usar = $('#ind-usar', d);
      $('#indica', d).className = 'indica' + (res ? ' tem-' + res.melhor : '');
      if (!res) { out.textContent = '—'; det.textContent = 'Digite o preço do etanol e da gasolina na bomba para saber qual compensa.'; usar.hidden = true; return; }
      out.textContent = res.melhor === 'etanol' ? 'Etanol' : 'Gasolina';
      const pct = Math.round(res.limite * 100);
      const partes = [];
      if (res.custoKm) partes.push(`Etanol ${R.reais(res.custoKm.etanol)}/km (${R.dec(res.kml.etanol, 1)} km/L) · Gasolina ${R.reais(res.custoKm.gasolina)}/km (${R.dec(res.kml.gasolina, 1)} km/L).`);
      partes.push(res.economia > 0 ? `${out.textContent} sai ${res.economia}% mais barato por km.` : 'Os dois custam o mesmo por km.');
      partes.push(`Etanol compensa até ${pct}% do preço da gasolina (hoje: ${Math.round(R.num(f.pr_etanol.value) / R.num(f.pr_gasolina.value) * 100)}%).`);
      partes.push(res.proprio ? `Pelo consumo do seu carro (${rend.etanol.trechos + rend.gasolina.trechos} tanques cheios${rend.etanol.recente && rend.gasolina.recente ? ', últimos 6 meses' : ''}).` : `Base: ${res.base}.`);
      const origem = ['etanol', 'gasolina'].filter((t) => !pd[t] && ultPrecos[t] && f['pr_' + t].value === R.dec(ultPrecos[t].preco, 2)).map((t) => `${t} pago em ${dataCurta(ultPrecos[t].data)}`);
      if (origem.length) partes.push(`Preço de ${origem.join(' e ')}; confira na bomba.`);
      det.textContent = partes.join(' ');
      usar.hidden = tipoSel() === res.melhor;
      usar.textContent = 'Usar ' + out.textContent.toLowerCase();
    };
    if (mostraIndica) {
      ['etanol', 'gasolina'].forEach((t) => f['pr_' + t].addEventListener('input', () => { guardaPreco(t, f['pr_' + t].value); indica(); }));
      f.preco_litro.addEventListener('input', () => {
        const t = tipoSel(); if (!f['pr_' + t] || !f.preco_litro.value || f.preco_litro.classList.contains('calculado')) return;
        f['pr_' + t].value = f.preco_litro.value; guardaPreco(t, f.preco_litro.value); indica();
      });
      f.querySelectorAll('input[name=combustivel]').forEach((i) => i.addEventListener('change', indica));
      $('#ind-usar', d).onclick = () => {
        const res = R.indicarCombustivel(f.pr_etanol.value, f.pr_gasolina.value, rend); if (!res) return;
        const ultG = [...E.abastecimentos].reverse().find((a) => R.tipoComb(a.combustivel) === 'gasolina' && R.COMBUSTIVEIS.includes(a.combustivel));
        const alvo = res.melhor === 'etanol' ? 'Etanol' : (ultG?.combustivel || 'Gasolina comum');
        const c = f.querySelector(`input[name=combustivel][value="${alvo}"]`); if (c) c.checked = true;
        if (!f.preco_litro.value) { f.preco_litro.value = f['pr_' + res.melhor].value; f.preco_litro.dispatchEvent(new Event('input', { bubbles: true })); }
        indica();
      };
      indica();
    }

    const tags = campoTags(d, 'abastecimentos', x?.tags);
    // ----- posto -----
    // Posição do abastecimento: no novo vem do GPS; na edição fica a que foi gravada na hora.
    const salvo = x?.lat != null ? { lat: Number(x.lat), lng: Number(x.lng), precisao: x.precisao } : null;
    let local = salvo;
    let extraPosto = null;  // dados do CNPJ lido na nota, para o cadastro do posto
    const dica = $('#dica-posto', d), sug = $('#sug-postos', d), info = $('#posto-info', d);
    const cadastrado = (nome) => E.postos.find((p) => p.nome.toLowerCase() === String(nome || '').trim().toLowerCase());
    const mostraInfo = () => {
      if (rec) { info.innerHTML = ''; return; }
      const nome = f.posto.value.trim(), p = cadastrado(nome);
      if (p) {
        info.innerHTML = `<span>${esc([p.razao_social && p.razao_social !== p.nome ? p.razao_social : '', p.endereco].filter(Boolean).join(' · ') || 'Posto cadastrado')}${etiquetas(p.tags)}</span><button type="button" class="btn pequeno fantasma" id="ver-posto">Cadastro</button>`;
        $('#ver-posto', d).onclick = () => formPosto(p, { aninhado: true, aoSalvar: (np) => { f.posto.value = np.nome; mostraInfo(); } });
      } else if (nome && E.postosAtivo) {
        info.innerHTML = `<span>${extraPosto ? esc([extraPosto.razao_social, extraPosto.endereco].filter(Boolean).join(' · ')) : 'Posto ainda sem cadastro.'}</span><button type="button" class="btn pequeno fantasma" id="cad-posto">${extraPosto ? 'Ver dados' : 'Cadastrar'}</button>`;
        $('#cad-posto', d).onclick = () => formPosto({ nome, ...(extraPosto || {}), ...(local && !x ? { lat: local.lat, lng: local.lng } : salvo || {}) },
          { aninhado: true, aoSalvar: (np) => { f.posto.value = np.nome; extraPosto = null; mostraInfo(); } });
      } else info.innerHTML = '';
    };
    f.posto.addEventListener('input', () => { extraPosto = null; mostraInfo(); });
    const ligaSug = () => d.querySelectorAll('#sug-postos [data-p], #meus-postos [data-p]').forEach((b) => { b.onclick = () => { f.posto.value = b.dataset.p; extraPosto = null; mostraInfo(); }; });
    ligaSug();
    const localizar = async (modo) => {
      // modo: 'novo' (abre o formulário), 'salvo' (edição com posição gravada), 'botao'
      let ponto = null;
      if (salvo && modo !== 'novo') { ponto = salvo; dica.textContent = 'Procurando postos perto de onde este abastecimento foi lançado…'; }
      else {
        dica.textContent = rec ? 'Procurando eletropostos pela localização…' : 'Procurando o posto pela localização…';
        try { ponto = await pegaGps(); } catch (e) { dica.textContent = erroGps(e) + ' Digite o nome do posto.'; return; }
        if (!x) local = ponto;
      }
      const raio = raioBusca(ponto.precisao);
      const cad = rec ? [] : R.postosPerto(E.postos, ponto.lat, ponto.lng, raio);
      const conhecido = rec ? null : R.postoConhecido(E.abastecimentos, ponto.lat, ponto.lng, Math.max(250, Math.min(ponto.precisao || 0, 600)));
      const hist = conhecido ? [{ nome: conhecido.nome, distancia: conhecido.distancia, historico: true }] : [];
      let mapa = [], falhou = false;
      const tipo = rec ? 'charging_station' : 'fuel';
      try { mapa = await buscaPostosOsm(ponto.lat, ponto.lng, tipo, raio); } catch { falhou = true; }
      // Nada no raio normal: tenta de novo mais longe (GPS pode ter errado o ponto).
      if (!falhou && !mapa.length && !cad.length && !hist.length && raio < 1200) {
        try { mapa = await buscaPostosOsm(ponto.lat, ponto.lng, tipo, 1200); } catch { /* fica sem */ }
      }
      if (!rec) {
        const conhecidos = [...new Set([...E.postos.map((p) => p.nome), ...doTipo.map((a) => a.posto).filter(Boolean)])];
        mapa = mapa.map((p) => { const k = R.postoParecido(p.nome, conhecidos); return k ? { ...p, nome: k, mapa: p.nome, historico: true } : p; });
      }
      const lista = R.juntaPostos(cad, hist, mapa).slice(0, 6);
      const manter = modo === 'salvo' || (modo === 'novo' && f.posto.value);
      const perto = Math.max(150, Math.min(ponto.precisao || 0, 300));
      if (lista.length && !manter && (lista[0].cadastrado || lista[0].historico || lista[0].distancia <= perto)) f.posto.value = lista[0].nome;
      const p0 = lista[0];
      dica.textContent = !lista.length
        ? (falhou ? 'O mapa não respondeu agora. Digite o nome ou cadastre o posto.' : `Nenhum ${rec ? 'eletroposto' : 'posto'} no mapa aqui perto. Digite o nome ou cadastre o posto para ele aparecer da próxima vez.`)
        : `${p0.cadastrado ? 'Posto cadastrado' : p0.historico ? 'Posto onde você já abasteceu' : 'Mais perto no mapa'}: ${p0.nome} (${p0.distancia} m). Toque para escolher:`
          + (ponto.precisao > 150 ? ` (GPS com precisão de ${ponto.precisao} m)` : '');
      sug.innerHTML = (rec ? '<button type="button" class="btn pequeno" data-p="Casa">Casa</button>' : '')
        + lista.map((p) => `<button type="button" class="btn pequeno" data-p="${esc(p.nome)}">${esc(p.nome)} · ${p.distancia} m</button>`).join('')
        + (!rec && E.postosAtivo ? `<button type="button" class="btn pequeno fantasma" id="cad-aqui">${I.mais} Cadastrar posto</button>` : '');
      ligaSug();
      $('#cad-aqui', d)?.addEventListener('click', () => formPosto({ nome: f.posto.value.trim() && !cadastrado(f.posto.value) ? f.posto.value.trim() : '', lat: ponto.lat, lng: ponto.lng, ...(extraPosto || {}) },
        { aninhado: true, aoSalvar: (np) => { f.posto.value = np.nome; extraPosto = null; mostraInfo(); } }));
      mostraInfo();
    };
    $('#localizar', d).onclick = () => localizar('botao');

    // ----- fotos -----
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
        if (preenche('litros', l.litros, 2)) lidos.push(rec ? 'kWh' : 'litros');
        if (preenche('valor', l.valor, 2)) lidos.push('total');
        if (!rec && l.combustivel) { const c = f.querySelector(`input[name=combustivel][value="${l.combustivel}"]`); if (c) { c.checked = true; lidos.push('combustível'); } }
        if (l.posto && preenche('posto', l.posto)) lidos.push('posto');
        const cn = R.soDigitos(l.cnpj);
        if (!rec && cn.length === 14) {
          const p = E.postos.find((z) => R.soDigitos(z.cnpj) === cn);
          if (p) { f.posto.value = p.nome; lidos.push('posto pelo CNPJ'); }
          else {
            try {
              extraPosto = R.postoDoCnpj(await D.buscarCnpj(cn));
              const nome = extraPosto.nome_fantasia || extraPosto.razao_social;
              if (nome) { f.posto.value = nome; lidos.push('posto pelo CNPJ'); }
            } catch { /* consulta fora do ar: fica o nome lido */ }
          }
        }
        mostraInfo();
        if (l.data && /^\d{4}-\d{2}-\d{2}$/.test(l.data) && preenche('data', l.data)) lidos.push('data');
        if (l.hora && /^\d{2}:\d{2}$/.test(l.hora) && preenche('hora', l.hora)) lidos.push('hora');
        if (l.pagamento && f.pagamento && [...f.pagamento.options].some((o) => o.value === l.pagamento)) { f.pagamento.value = l.pagamento; lidos.push('pagamento'); }
        dicaFoto.textContent = (lidos.length ? 'Lido: ' + lidos.join(', ') + '. Confira antes de salvar.' : 'Não achei dados na foto.') + (l.observacao ? ' ' + l.observacao : '');
      } catch (e) { dicaFoto.textContent = e.message; }
      finally { d.querySelectorAll('.fotos .btn').forEach((b) => b.removeAttribute('aria-disabled')); }
    }));
    mostraInfo();
    if (!x) localizar('novo'); else if (salvo && !rec) localizar('salvo');
    ligarRodape(d, 'abast', x, async (r) => {
      const c = R.completaAbastecimento(r);
      if (!r.data || c.valor == null) { aviso(rec ? 'Informe a data e o valor (ou R$/kWh e kWh).' : 'Informe a data e o valor (ou preço e litros).', true); return null; }
      const posto = r.posto?.trim() || null;
      const postoId = rec || !posto ? null : await garantirPosto(posto, x ? salvo : local, extraPosto);
      return {
        data: r.data, hora: r.hora || null, veiculo_id: r.veiculo_id || null, combustivel: rec ? R.ELETRICO : r.combustivel,
        odometro: R.num(r.odometro) != null ? Math.round(R.num(r.odometro)) : null,
        preco_litro: c.preco_litro, litros: c.litros, tanque_cheio: !!r.tanque_cheio,
        // valor = o que foi pago (total da bomba menos o desconto); o desconto fica guardado à parte.
        valor: Math.round((c.valor - (R.num(r.desconto) || 0)) * 100) / 100, desconto: R.num(r.desconto) || 0,
        posto, pagamento: pagamentoDe(r), obs: r.obs?.trim() || null, tags: tags.valores(),
        ...(E.postosAtivo ? { posto_id: postoId } : {}),
        ...(!x && local ? { lat: local.lat, lng: local.lng, precisao: local.precisao ?? null } : {}),
      };
    });
  });
}

// Cadastro de um posto: nome, CNPJ (busca razão social e endereço), bandeira e posição no mapa.
function formPosto(p = null, op = {}) {
  const abre = op.aninhado ? abrir2 : abrir, fecha = op.aninhado ? fechar2 : fechar;
  const editando = !!p?.id;
  abre(`<form class="pilha" novalidate data-guia="posto"><h2>${editando ? 'Posto' : 'Novo posto'}</h2>
    ${campo('Nome (como você chama o posto)', `<input name="nome" required placeholder="ex.: Ale Pavão" value="${esc(p?.nome || '')}">`)}
    <label class="campo"><span>CNPJ (está na nota fiscal)</span><div class="com-botao"><input name="cnpj" inputmode="numeric" placeholder="só números" value="${esc(R.formataCnpj(p?.cnpj || ''))}"><button type="button" class="btn" id="buscar-cnpj">Buscar</button></div></label>
    <div class="dica" id="dica-cnpj"></div>
    ${campo('Nome fantasia', `<input name="nome_fantasia" value="${esc(p?.nome_fantasia || '')}">`)}
    ${campo('Razão social', `<input name="razao_social" value="${esc(p?.razao_social || '')}">`)}
    ${campo('Endereço', `<input name="endereco" value="${esc(p?.endereco || '')}">`)}
    ${campo('Bandeira', `<input name="bandeira" list="bandeiras" placeholder="ex.: Ale, Ipiranga, Shell, Petrobras" value="${esc(p?.bandeira || '')}"><datalist id="bandeiras">${['Ale', 'Ipiranga', 'Shell', 'Petrobras', 'BR', 'Raízen', 'Bandeira branca'].map((b) => `<option value="${b}">`).join('')}</datalist>`)}
    <div class="chave"><span id="loc-txt">${p?.lat != null ? 'Local no mapa salvo' : 'Sem local no mapa'}</span><button type="button" class="btn pequeno" id="usar-gps">${I.pino} Estou no posto</button></div>
    <div class="dica" id="dica-loc">${p?.lat != null ? `<a href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}" target="_blank" rel="noopener">Ver no mapa</a>` : 'Com o local salvo, o site acha este posto sozinho no próximo abastecimento.'}</div>
    <div id="tags"></div>
    <div class="acoes">${editando ? '<button type="button" class="btn perigo esq" id="apagar">Apagar</button>' : ''}<button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario" id="salvar">Salvar</button></div></form>`, (d) => {
    const f = $('form', d);
    const tags = campoTags(d, 'postos', p?.tags);
    let pos = p?.lat != null ? { lat: Number(p.lat), lng: Number(p.lng) } : null;
    $('#cancelar', d).onclick = fecha;
    f.cnpj.addEventListener('input', () => { const v = R.soDigitos(f.cnpj.value); if (v.length === 14) f.cnpj.value = R.formataCnpj(v); });
    $('#buscar-cnpj', d).onclick = async () => {
      const dc = $('#dica-cnpj', d); dc.textContent = 'Consultando a Receita…';
      try {
        const i = R.postoDoCnpj(await D.buscarCnpj(f.cnpj.value));
        if (i.razao_social) f.razao_social.value = i.razao_social;
        if (i.nome_fantasia) f.nome_fantasia.value = i.nome_fantasia;
        if (i.endereco) f.endereco.value = i.endereco;
        if (!f.nome.value.trim()) f.nome.value = i.nome_fantasia || i.razao_social || '';
        dc.textContent = 'Dados da Receita preenchidos. Confira o nome.';
      } catch (e) { dc.textContent = e.message; }
    };
    if (!editando && p?.cnpj && !p?.razao_social) $('#buscar-cnpj', d).click();
    const marcaLocal = async (np) => {
      pos = np;
      $('#loc-txt', d).textContent = 'Local no mapa salvo';
      $('#dica-loc', d).textContent = 'Local marcado' + (np.precisao ? ` (precisão de ${np.precisao} m)` : '') + '.';
      if (!f.endereco.value.trim()) { try { f.endereco.value = await enderecoDoPonto(np.lat, np.lng) || ''; } catch { /* sem endereço */ } }
    };
    $('#usar-gps', d).onclick = async () => {
      $('#dica-loc', d).textContent = 'Pegando a localização…';
      try { await marcaLocal(await pegaGps()); } catch (e) { $('#dica-loc', d).textContent = erroGps(e); }
    };
    if (!editando && pos && !f.endereco.value.trim()) marcaLocal(pos);
    $('#apagar', d)?.addEventListener('click', async () => {
      if (!await confirmar('Apagar posto?', 'Sai só do cadastro de postos. Os abastecimentos continuam com o nome.', 'Apagar')) return;
      try { await D.excluir('postos', p.id); fecha(); await recarregar(); render(); aviso('Posto apagado'); } catch (e) { aviso(e.message, true); }
    });
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const r = leForm(f), nome = r.nome.trim();
      if (!nome) return aviso('Informe o nome do posto.', true);
      const outro = E.postos.find((z) => z.nome.toLowerCase() === nome.toLowerCase() && z.id !== p?.id);
      if (outro) return aviso('Já existe um posto com esse nome.', true);
      const btn = $('#salvar', d); btn.disabled = true;
      try {
        const reg = {
          ...(editando ? { id: p.id } : {}), nome, cnpj: R.soDigitos(r.cnpj) || null, nome_fantasia: r.nome_fantasia.trim() || null,
          razao_social: r.razao_social.trim() || null, endereco: r.endereco.trim() || null, bandeira: r.bandeira.trim() || null,
          lat: pos?.lat ?? null, lng: pos?.lng ?? null, tags: tags.valores(),
        };
        const salvoP = await D.salvar('postos', reg);
        // Nome trocado: os abastecimentos com o nome antigo passam a usar o novo.
        const antigo = (p?.nome || '').toLowerCase();
        if (antigo && antigo !== nome.toLowerCase()) {
          for (const a of E.abastecimentos.filter((z) => (z.posto || '').toLowerCase() === antigo || (editando && z.posto_id === p.id))) {
            await D.salvar('abastecimentos', { id: a.id, posto: nome, posto_id: salvoP.id });
          }
        }
        fecha(); await recarregar();
        if (!op.aninhado) render();
        op.aoSalvar?.(salvoP);
        if (!semTags(salvoP)) aviso('Posto salvo');
      } catch (e) { aviso(/duplicate|unique/i.test(e.message) ? 'Já existe um posto com esse nome.' : e.message, true); btn.disabled = false; }
    };
  });
}

// Sugestões de origem e destino: primeiro os lugares salvos com nome, depois os já usados.
const lugaresUsados = () => [...new Set([...E.lugares.map((l) => l.nome), ...E.corridas.flatMap((c) => [c.origem, ...destinosDe(c)]).filter(Boolean).sort()])];
async function salvaLugar(novo, antigo) {
  const s = await D.guardar('lugar', { ...antigo, ...novo });
  E.lugares = [...D.lugaresSalvos()]; if (E.aba === 'ajustes') render();
  return s;
}
function formCorrida(x = {}) {
  const editando = !!x.id;
  const appNome = x.app || '99';
  const vId = x.veiculo_id || veiculoPadrao();
  abrir(`<form class="pilha" novalidate data-guia="corrida"><h2>${editando ? 'Editar corrida' : appNome === 'Particular' ? 'Corrida particular' : 'Corrida ' + esc(appNome)}</h2>
    ${campo('App', chips('app', R.APPS, appNome))}
    <div id="bloco-traj" class="pilha">
      <div>${campo('Origem', `<input name="origem" list="lista-lugares" autocomplete="off" maxlength="120" placeholder="endereço, lugar ou coordenada" value="${esc(x.origem || '')}">`)}
      <select id="achou-origem" class="achou" hidden></select></div>
      <div id="paradas"></div>
      <div class="dica" id="dica-rota" aria-live="polite"></div>
      <div id="mapa-rota"></div>
      <datalist id="lista-lugares">${lugaresUsados().map((l) => `<option value="${esc(l)}"></option>`).join('')}</datalist>
    </div>
    ${editando ? '' : `<div class="fotos" id="bloco-print"><span>Preencher pelo print do app (pode escolher vários)</span><label class="btn pequeno largo">${I.camera} Escolher prints<input type="file" accept="image/*" multiple data-print hidden></label><div class="dica" id="dica-print"></div><div id="lista-print"></div></div>`}
    <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${x.data || R.hojeLocal()}">`)}${campo('Início', `<input type="time" name="inicio" value="${x.inicio || (appNome === 'Particular' ? '' : R.horaLocal())}">`)}</div>
    <div id="bloco-km" class="pilha">
      <div class="grade-2">${campo('Fim', `<input type="time" name="fim" value="${x.fim || ''}">`)}<div id="vaga-min"></div></div>
      <div class="grade-3">
        ${campo('Km inicial', `<input name="km_inicio" inputmode="decimal" placeholder="hodômetro" value="${x.km_inicio != null ? R.dec(x.km_inicio, x.km_inicio % 1 ? 1 : 0) : ''}">`)}
        ${campo('Km final', `<input name="km_fim" inputmode="decimal" placeholder="hodômetro" value="${x.km_fim != null ? R.dec(x.km_fim, x.km_fim % 1 ? 1 : 0) : ''}">`)}
        <div id="vaga-km"></div>
      </div>
      <div class="dica" id="dica-part" aria-live="polite"></div>
    </div>
    <div class="grade-3" id="linha-ganho">
      ${campo('Ganho R$', `<input name="valor" inputmode="numeric" data-moeda required value="${x.valor != null ? R.dec(x.valor, 2) : ''}">`)}
      ${campo('Km', `<input name="km" inputmode="decimal" value="${x.km != null ? R.dec(x.km, 1) : ''}">`)}
      ${campo('Minutos', `<input name="minutos" inputmode="numeric" value="${x.minutos ?? ''}">`)}
    </div>
    <div class="grade-2">
      ${campoPagamento(R.PAGAMENTOS, x.pagamento)}
      ${campo('Gorjeta R$', `<input name="gorjeta" inputmode="numeric" data-moeda value="${Number(x.gorjeta) ? R.dec(x.gorjeta, 2) : ''}">`)}
    </div>
    <div id="bloco-part" class="grade-2">
      ${campo('Pedágio R$ (gasto)', `<input name="pedagio" inputmode="numeric" data-moeda value="${Number(x.pedagio) ? R.dec(x.pedagio, 2) : ''}">`)}
      ${campo('Cliente', `<input name="cliente" value="${esc(x.cliente || '')}">`)}
    </div>
    <div id="tags"></div>
    <details class="mais" ${x.pago_usuario || x.tipo || x.obs ? 'open' : ''}><summary>Mais detalhes</summary><div class="pilha">
      ${campo('Pago pelo passageiro R$ (a taxa do app é a diferença)', `<input name="pago_usuario" inputmode="numeric" data-moeda value="${x.pago_usuario != null ? R.dec(x.pago_usuario, 2) : ''}">`)}
      ${campo('Categoria', `<input name="tipo" placeholder="Pop, Pop Expresso, Comfort…" value="${esc(x.tipo || '')}">`)}
      ${selVeiculo(vId)}
      ${campo('Observação', `<textarea name="obs">${esc(x.obs || '')}</textarea>`)}
    </div></details>
    ${rodape(editando ? x : null)}</form>`, (d) => {
    const f = $('form', d);
    const particular = () => f.app.value === 'Particular';
    const tags = campoTags(d, 'corridas', x.tags);
    const paradas = criaParadas($('#paradas', d), { lista: 'lista-lugares', valores: destinosDe(x), dica: 'endereço, lugar ou coordenada', achados: true, aoMudar: (tipo, l) => mudouLugar(tipo, l) });
    // ----- estimativa pela rota: completa km e minutos que estiverem vazios; o que foi digitado fica -----
    const origem = { campo: f.origem, achado: $('#achou-origem', d), rotulo: 'Origem', ponto: null };
    const dicaRota = $('#dica-rota', d);
    let rota = null, vezRota = 0;
    // Veio de um orçamento: km e tempo previstos ficam como estimativa até a pessoa informar os reais.
    let previsto = x.orc ? { km: R.num(x.orc.km), minutos: minPrevisto(x.orc) } : null;
    const soltaPrevisto = () => { if (!x.orc?.idavolta) previsto = null; };
    const lugaresDaRota = () => [origem, ...paradas.linhas()];
    const mapa = criaConferencia($('#mapa-rota', d), { lugares: lugaresDaRota, aoMoverPino: () => { soltaPrevisto(); estima(); }, aoPedir: () => estima(), aoTrocarCaminho: () => { soltaPrevisto(); recalcula(); dizRota(); },
      salvos: D.lugaresSalvos, aoSalvar: salvaLugar });
    const dizRota = () => {
      if (previsto) { dicaRota.textContent = `Previsto no orçamento: ${R.dec(previsto.km, 1)} km em ${R.duracaoCurta(previsto.minutos * 60000)}. Informe o horário e o km reais para comparar depois.`; return; }
      const km = R.num(digitado('km')) ?? R.kmRodados(f.km_inicio.value, f.km_fim.value), kmR = +rota.ida.km.toFixed(1);
      dicaRota.textContent = `Estimativa da rota: ${R.dec(kmR, 1)} km em ${R.duracaoCurta(minRota() * 60000)}. ` + (km != null && km !== kmR ? `Mantive os ${R.dec(km, km % 1 ? 1 : 0)} km já preenchidos.` : 'Km e tempo podem ser alterados.');
    };
    const minRota = () => {
      if (previsto) return previsto.minutos;
      if (!rota) return null;
      if (rota.ida.previsto) return Math.round(rota.ida.minutos);
      const h = digitado('inicio') || digitado('fim') || R.horaLocal();
      return Math.round(rota.ida.minutos * C.fatorDaHora(rota.fatores, f.data.value || R.hojeLocal(), h, rota.ida.km));
    };
    const recalcula = () => { contaTempo(); contaKm(); mostraDica(); };
    const estima = async () => {
      const ls = lugaresDaRota(), vez = ++vezRota;
      if (!particular() || ls.some((l) => !l.campo.value.trim())) return;
      dicaRota.textContent = 'Estimando km e tempo…';
      try {
        const ps = [];
        for (const l of ls) { ps.push(await D.acharLugar(l, estima)); if (vez !== vezRota) return; }
        const r = await D.buscarTrechos(ps, new Date(`${f.data.value || R.hojeLocal()}T${f.inicio.value || R.horaLocal()}`), () => vez === vezRota);
        if (!r) return;
        // Demora de cada horário nas suas corridas (a mesma conta do Tarifômetro).
        const fatores = await (async () => { _painel ||= await D.carregarPainel(); return C.fatoresTransito(C.juntaDados(C.lePainel(_painel), E).corridas); })().catch(() => null);
        if (vez !== vezRota) return;
        rota = { pontos: ps, trechos: r.trechos, ida: r.ida, fatores }; recalcula(); dizRota(); mapa.mostra(rota); confereGuia();
      } catch (e) { if (vez === vezRota) dicaRota.textContent = e.message; }
    };
    const mudouLugar = (tipo, l) => {
      if (tipo === 'pronto') return estima();
      if (tipo === 'texto') { l.ponto = null; l.achado.hidden = true; }
      vezRota++; dicaRota.textContent = ''; mapa.some();
      if (rota || previsto) { rota = previsto = null; recalcula(); }
      if (tipo === 'lista') estima();
    };
    f.origem.addEventListener('input', () => mudouLugar('texto', origem));
    f.origem.addEventListener('change', () => setTimeout(() => d.contains(f) && estima(), 300));
    // ----- particular: início, fim e minutos se completam; km sai do hodômetro ou é digitado -----
    const cMin = f.minutos.closest('label'), cKm = f.km.closest('label'), linhaGanho = $('#linha-ganho', d);
    const digitado = (n) => (f[n].classList.contains('calculado') ? '' : f[n].value);
    // Campo em edição fica quieto: dá para apagar tudo e digitar outro valor.
    const poe = (n, v) => { if (digitado(n) || (document.activeElement === f[n] && !f[n].value)) return; f[n].value = v ?? ''; f[n].classList.toggle('calculado', v != null && v !== ''); };
    const contaTempo = (origem) => {
      if (digitado('inicio') && digitado('fim') && digitado('minutos')) f[origem === 'minutos' ? 'fim' : 'minutos'].classList.add('calculado');
      const t = R.completaTempo({ inicio: digitado('inicio'), fim: digitado('fim'), minutos: digitado('minutos') }, f.data.value === R.hojeLocal() ? R.horaLocal() : null);
      if (t.minutos == null && (rota || previsto)) {  // sem tempo informado: usa o da rota
        const e = minRota(), i = digitado('inicio'), z = digitado('fim');
        Object.assign(t, i || z ? R.completaTempo({ inicio: i, fim: z, minutos: e }) : { minutos: e });
      }
      ['inicio', 'fim', 'minutos'].forEach((n) => poe(n, t[n]));
    };
    const contaKm = () => {
      const km = R.kmRodados(f.km_inicio.value, f.km_fim.value);
      if (km != null) poe('km', R.dec(km, km % 1 ? 1 : 0)); else poe('km', previsto ? R.dec(previsto.km, 1) : rota ? R.dec(rota.ida.km, 1) : null);
    };
    const mostraDica = () => {
      const a = R.num(f.km_inicio.value), b = R.num(f.km_fim.value), km = R.kmRodados(a, b), kmD = R.num(f.km.value), m = R.num(f.minutos.value);
      $('#dica-part', d).textContent = [
        f.inicio.value && f.fim.value && m != null ? `${f.inicio.value} às ${f.fim.value}${f.fim.value < f.inicio.value ? ' do dia seguinte' : ''}: ${R.duracaoCurta(m * 60000)}` : '',
        a != null && b != null && b < a ? 'o km final está menor que o inicial' : km != null && kmD != null && kmD !== km ? `pelo hodômetro seriam ${R.dec(km, 1)} km` : '',
      ].filter(Boolean).join(' · ') || 'Preencha início e fim, ou só os minutos. Km pelo hodômetro, pelos endereços ou digitado.';
    };
    ['inicio', 'fim', 'minutos', 'km_inicio', 'km_fim', 'km', 'data'].forEach((n) => f[n].addEventListener('input', () => {
      if (n !== 'data') f[n].classList.remove('calculado');
      if (!particular()) return;
      if (n.startsWith('km')) contaKm(); else contaTempo(n);
      mostraDica();
    }));
    // Saiu de um campo que ficou vazio: volta a valer a conta.
    ['inicio', 'fim', 'minutos', 'km'].forEach((n) => f[n].addEventListener('blur', () => { if (particular() && !f[n].value) recalcula(); }));
    if (x.km != null && x.km === R.kmRodados(x.km_inicio, x.km_fim)) f.km.classList.add('calculado');
    const trocaApp = () => {
      const p = particular();
      $('#bloco-km', d).hidden = !p;
      if (p) { $('#vaga-min', d).append(cMin); $('#vaga-km', d).append(cKm); } else linhaGanho.append(cKm, cMin);
      linhaGanho.classList.toggle('so-um', p);
      if (!editando && !inicioMexido && !x.inicio) { f.inicio.value = p ? '' : R.horaLocal(); f.inicio.classList.remove('calculado'); }
      if (p) {
        if (f.inicio.value && f.fim.value) f.minutos.classList.add('calculado');
        contaTempo('inicio'); mostraDica();
      }
    };
    let inicioMexido = false;
    f.inicio.addEventListener('input', () => { inicioMexido = true; });
    const ajusta = () => { trocaApp(); if (!editando) $('h2', d).textContent = f.app.value === 'Particular' ? 'Corrida particular' : f.app.value === 'iFood' || f.app.value === 'Lalamove' ? 'Entrega ' + f.app.value : 'Corrida ' + f.app.value; $('#bloco-part', d).hidden = $('#bloco-traj', d).hidden = f.app.value !== 'Particular'; if ($('#bloco-print', d)) $('#bloco-print', d).hidden = f.app.value === 'Particular'; };
    // ----- leitura de prints -----
    const inpPrint = d.querySelector('input[data-print]');
    const dicaP = $('#dica-print', d), listaP = $('#lista-print', d);
    const pagValido = (p) => (p && [...f.pagamento.options].some((o) => o.value === p) ? p : null);
    const montaCorrida = (c, appNome) => corridaDoPrint(c, appNome, f.veiculo_id?.value || vId || null);
    inpPrint?.addEventListener('change', async () => {
      const arqs = [...(inpPrint.files || [])]; inpPrint.value = ''; if (!arqs.length) return;
      const appNome = f.app.value;
      listaP.innerHTML = ''; dicaP.textContent = `Lendo ${arqs.length === 1 ? 'o print' : arqs.length + ' prints'}… pode levar até um minuto.`;
      inpPrint.closest('label').setAttribute('aria-disabled', 'true');
      try {
        const partes = (await Promise.all(arqs.map(preparaPrint))).flat();
        if (partes.length > 20) throw new Error('Prints demais de uma vez. Escolha menos prints.');
        const l = await D.lerPrints(appNome, partes, R.hojeLocal());
        const cs = corridasLidas(l);
        if (!cs.length) { dicaP.textContent = 'Não achei corridas no print.' + (l.observacao ? ' ' + l.observacao : ''); return; }
        if (cs.length === 1) {
          const c = cs[0];
          f.data.value = c.data; f.inicio.value = c.inicio;
          f.valor.value = R.dec(c.valor, 2);
          if (c.km != null) f.km.value = R.dec(c.km, 1);
          const m = montaCorrida(c, appNome).minutos; if (m != null) f.minutos.value = m;
          if (c.gorjeta) f.gorjeta.value = R.dec(c.gorjeta, 2);
          if (c.pago_usuario != null) f.pago_usuario.value = R.dec(c.pago_usuario, 2);
          if (c.categoria) f.tipo.value = c.categoria;
          const pg = pagValido(c.pagamento); if (pg) f.pagamento.value = pg;
          ['data', 'inicio', 'valor', 'km', 'minutos'].forEach((n) => f[n].value && f[n].classList.add('lido'));
          dicaP.textContent = (jaLancada(c, appNome) ? 'Atenção: já existe corrida desse app nesse dia e hora. ' : 'Lido. ') + 'Confira antes de salvar.' + (l.observacao ? ' ' + l.observacao : '');
          return;
        }
        dicaP.textContent = `Achei ${cs.length} corridas. Desmarque as que não quer lançar.` + (l.observacao ? ' ' + l.observacao : '');
        listaP.innerHTML = `<ul class="lista">${cs.map((c, i) => { const ja = jaLancada(c, appNome); return `<li class="sel-print"><label><input type="checkbox" data-i="${i}" ${ja ? '' : 'checked'}><span><b>${esc(dataCurta(c.data))} ${esc(c.inicio)}</b> · ${R.reais(c.valor)}${c.km != null ? ' · ' + R.dec(c.km, 1) + ' km' : ''}${c.minutos != null ? ' · ' + Math.round(c.minutos) + ' min' : ''}${ja ? ' · <em>já lançada</em>' : ''}</span></label></li>`; }).join('')}</ul>
          <button type="button" class="btn primario largo" id="lancar-varias">Lançar as marcadas</button>`;
        $('#lancar-varias', d).onclick = async (ev) => {
          const marcadas = [...listaP.querySelectorAll('input[data-i]:checked')].map((i) => cs[+i.dataset.i]);
          if (!marcadas.length) return aviso('Nenhuma corrida marcada.', true);
          ev.target.disabled = true;
          try {
            for (const c of marcadas) await D.salvar('corridas', montaCorrida(c, appNome));
            fechar(); await recarregar(); render(); aviso(`${marcadas.length} ${marcadas.length === 1 ? 'corrida lançada' : 'corridas lançadas'}`);
          } catch (e) { aviso(e.message, true); ev.target.disabled = false; }
        };
      } catch (e) { dicaP.textContent = e.message; }
      finally { inpPrint.closest('label').removeAttribute('aria-disabled'); }
    });
    f.querySelectorAll('input[name=app]').forEach((i) => i.addEventListener('change', ajusta));
    if (x.rotaPronta) {  // veio do Tarifômetro: mesmo mapa, sem buscar de novo
      const { lugares, ...r } = x.rotaPronta; rota = r;
      lugaresDaRota().forEach((l, i) => { l.ponto = lugares[i]; });
    }
    if (previsto) {
      lugaresDaRota().forEach((l, i) => { l.ponto = x.orc.pontos?.[i] || null; });
      ['km', 'minutos'].forEach((n) => f[n].classList.add('calculado')); dizRota();
    }
    ajusta();
    let mediu = null;
    if (rota) { dizRota(); mapa.mostra(rota); } else if (lugaresDaRota().every((l) => l.campo.value.trim())) mapa.convida();
    ligarRodape(d, 'corrida', editando ? x : null, (r) => {
      const valor = R.num(r.valor), part = r.app === 'Particular';
      if (part && !r.inicio && (r.fim || r.minutos)) { aviso('Informe também a hora de início ou de fim da corrida.', true); return null; }
      if (!r.data || !r.inicio || valor == null) { aviso('Informe data, início e ganho.', true); return null; }
      const kmIni = part ? R.num(r.km_inicio) : null, kmFim = part ? R.num(r.km_fim) : null;
      if (kmIni != null && kmFim != null && kmFim < kmIni) { aviso('O km final está menor que o inicial.', true); return null; }
      const minutos = R.num(r.minutos);
      mediu = { km: !!digitado('km') || (kmIni != null && kmFim != null), min: !!(digitado('fim') || digitado('minutos')) };
      return {
        app: r.app, data: r.data, inicio: r.inicio, minutos: minutos != null ? Math.round(minutos) : null,
        fim: minutos != null ? R.somaHora(r.inicio, minutos) : null, km: R.num(r.km), valor,
        gorjeta: R.num(r.gorjeta) || 0, pago_usuario: R.num(r.pago_usuario), pagamento: pagamentoDe(r),
        km_inicio: kmIni, km_fim: kmFim, pedagio: part ? R.num(r.pedagio) || 0 : 0,
        origem: part ? (r.origem?.trim() || null) : null, ...paraBanco(part ? paradas.valores() : []),
        cliente: part ? (r.cliente?.trim() || null) : null, tipo: r.tipo?.trim() || null,
        veiculo_id: r.veiculo_id || vId || null, obs: r.obs?.trim() || null, tags: T.daCorrida(tags.valores(), { ...r, km: R.num(r.km) }),
      };
    }, x.orc && ((salvo) => D.guardar('orcamento', { ...x.orc, corrida_id: salvo.id, mediu })));
  });
}

// ---------- Tarifômetro: calculadora de corrida particular ----------
let _painel = null;  // linhas do painel, lidas uma vez por abertura do site
function formCalculo(inicial = null) {
  const orc = inicial?.orc ? E.orcamentos.find((o) => o.id === inicial.orc) : null;  // reabrindo um orçamento guardado
  const lugares = lugaresUsados();
  const daqui = new Date(Date.now() + 30 * 60000);
  const chave = (nome, t, sub, on) => `<label class="chave"><span>${t}<small class="fraco" style="display:block">${sub}</small></span><input type="checkbox" name="${nome}" ${on ? 'checked' : ''}></label>`;
  abrir(`<form class="pilha calc" novalidate data-guia="tarifa"><div class="calc-topo"><img class="marca-calc" src="assets/tarifometro.svg" width="46" height="46" alt=""><div><h2>Tarifômetro</h2><small class="fraco">quanto cobrar na corrida particular</small></div></div>
    ${orc ? `<div class="faixa">Orçamento de <b>${esc(orc.cliente)}</b>: você passou <b>${R.reais(orc.preco)}</b>. Se mudar algo, toque em Guardar.</div>` : ''}
    ${campo('Origem (onde o passageiro embarca)', `<div class="com-botao"><input name="origem" list="calc-lugares" autocomplete="off" maxlength="150" placeholder="endereço, lugar ou coordenada"><button type="button" class="btn" id="calc-gps" aria-label="Usar onde estou como origem">${I.pino}</button></div>`)}
    <select id="achou-origem" aria-label="Endereço encontrado da origem" hidden></select>
    <div id="calc-paradas"></div>
    <datalist id="calc-lugares">${lugares.map((l) => `<option value="${esc(l)}"></option>`).join('')}</datalist>
    <div class="grade-2">${campo('Data', `<input type="date" name="data" value="${R.hojeLocal(daqui)}">`)}${campo('Hora de saída', `<input type="time" name="hora" value="${R.horaLocal(daqui)}">`)}</div>
    ${selVeiculo(veiculoPadrao())}
    <button type="button" class="btn largo" id="calc-rota">${I.pino} Buscar km e tempo</button>
    <div class="dica" id="calc-dica" aria-live="polite"></div>
    <div id="calc-mapa"></div>
    <div class="dica" id="calc-ped" aria-live="polite"></div>
    <div class="grade-2">${campo('Km da corrida', '<input name="km" inputmode="decimal">')}${campo('Minutos (com trânsito)', '<input name="minutos" inputmode="numeric">')}</div>
    ${chave('idavolta', 'Ida e volta com o passageiro', 'dobra os km e busca o tempo da volta')}
    ${chave('volta', 'Volto vazio', 'opcional: cobra também os km e o tempo da volta')}
    <div class="grade-3">
      ${campo('Km até buscar', '<input name="busca" inputmode="decimal" placeholder="0">')}
      ${campo('Espera (min)', '<input name="espera" inputmode="numeric" placeholder="0">')}
      ${campo('Pedágio R$', '<input name="pedagio" inputmode="numeric" data-moeda placeholder="automático">')}
    </div>
    ${chave('adicional', 'Noite, domingo ou feriado', '<span id="calc-adic"></span>')}
    <div class="campo"><span class="rot-campo">Extras</span><div class="chips">${C.EXTRAS.map(([k, n]) => `<label><input type="checkbox" name="ex_${k}"><span>${n}</span></label>`).join('')}</div></div>
    <details class="mais" id="calc-ajustes"><summary>Mudar valores dos adicionais</summary><div class="pilha">
      <div class="grade-3">${campo('Adicional %', '<input name="aj_noite_pct" inputmode="decimal">')}${campo('Noite começa', '<input type="time" name="aj_noite_ini">')}${campo('Noite termina', '<input type="time" name="aj_noite_fim">')}</div>
      <div class="grade-2">${campo('Valor mínimo R$', '<input name="aj_minimo" inputmode="numeric" data-moeda>')}${C.EXTRAS.map(([k, n]) => campo(n + ' R$', `<input name="aj_${k}" inputmode="numeric" data-moeda>`)).join('')}</div>
      <button type="button" class="btn largo" id="calc-salva-aj">Salvar valores</button></div></details>
    <div class="campo"><span class="rot-campo">Lucro para este cliente</span><div class="chips">${C.NIVEIS.map(([k, n, , p], i) => `<label><input type="radio" name="nivel" value="${k}" ${i ? '' : 'checked'}><span>${n} <small id="calc-n-${k}">${p}%</small></span></label>`).join('')}</div></div>
    <div class="campo"><span class="rot-campo">Pagamento</span><div class="chips">${FORMAS.map(([k, n]) => `<label><input type="radio" name="forma" value="${k}" ${k === 'avista' ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
    <div class="grade-2"><div id="vaga-parcelas" hidden>${campo('Parcelas', `<select name="parcelas">${Object.keys(C.TAXAS.parcelado).map((n) => `<option value="${n}">${n}x</option>`).join('')}</select>`)}</div>
      <div id="vaga-taxa" hidden>${campo('Taxa da maquininha %', '<input name="taxa" inputmode="decimal">')}</div></div>
    <section id="calc-res" aria-live="polite"></section>
    <div class="acoes"><button type="button" class="btn fantasma esq" id="cancelar">Fechar</button><button type="button" class="btn" id="calc-copiar" disabled>Copiar</button><button type="button" class="btn" id="calc-guardar" disabled>Guardar</button><button type="button" class="btn primario" id="calc-lancar" disabled>Lançar</button></div></form>`, (d) => {
    const f = $('form', d), dica = $('#calc-dica', d), res = $('#calc-res', d);
    // Cada lugar: { campo, achado (lista de endereços), rotulo, ponto: { texto, lugares: [...], i } }
    const origem = { campo: f.origem, achado: $('#achou-origem', d), rotulo: 'Origem', ponto: null };
    const paradas = criaParadas($('#calc-paradas', d), { lista: 'calc-lugares', tamanho: 150, dica: 'endereço, lugar ou coordenada', achados: true,
      aoMudar: (tipo, l) => { if (tipo === 'pronto') return; if (tipo === 'texto') limpaPonto(l); esqueceRota(); } });
    const lugaresDaRota = () => [origem, ...paradas.linhas()];
    let rota = null;    // { pontos, trechos, ida, volta } da última busca
    const mapa = criaConferencia($('#calc-mapa', d), { lugares: lugaresDaRota, aoMoverPino: () => buscaRota(),
      aoTrocarCaminho: () => { ['km', 'minutos', 'pedagio'].forEach((n) => delete f[n].dataset.mao); aplicaRota(); mostra(); }, salvos: D.lugaresSalvos, aoSalvar: salvaLugar });
    let base = null, erroBase = '', ultimo = null, buscando = 0;
    f.onsubmit = (ev) => { ev.preventDefault(); $('#calc-rota', d).click(); };
    $('#cancelar', d).onclick = fechar;

    // ----- custo do carro (do painel) -----
    const montaBase = () => {
      if (!_painel) return;
      const p = C.lePainel(_painel), dados = C.juntaDados(p, E), hoje = R.hojeLocal();
      const vId = f.veiculo_id?.value || veiculoPadrao(), nome = C.nomeNoPainel(veiculoNome(vId), p.carros);
      let custo = C.custoDoCarro(dados, nome, hoje), emprestado = null;
      if (!custo) {  // carro novo: usa o custo do outro carro com mais km registrados
        const outros = [...new Set(dados.abastecimentos.map((a) => a.veiculo))].map((n) => C.custoDoCarro(dados, n, hoje)).filter(Boolean).sort((a, b) => b.km - a.km);
        custo = outros[0] || null; emprestado = custo?.carro || null;
      }
      base = { dados, custo, emprestado, nome, fatores: C.fatoresTransito(dados.corridas), faixas: C.faixasDeLucro(p.semaforo) };
      C.NIVEIS.forEach(([k]) => { $('#calc-n-' + k, d).textContent = base.faixas[k] + '%'; });
    };
    const carregaBase = async () => {
      erroBase = '';
      try { _painel ||= await D.carregarPainel(); montaBase(); leAjustes(); } catch (e) { erroBase = e.message; }
      if (d.contains(f)) { aplicaRota(); mostra(); }
    };

    // ----- adicionais -----
    let aj = { ...C.AJUSTES_PADRAO };
    const TEXTO_AJ = ['noite_ini', 'noite_fim'];
    const poeAjustes = () => Object.entries(aj).forEach(([k, v]) => { f['aj_' + k].value = TEXTO_AJ.includes(k) ? v : R.dec(v, k === 'noite_pct' && !(v % 1) ? 0 : 2); });
    const leAjustes = () => { aj = { ...C.AJUSTES_PADRAO, ...(_painel.find((x) => x.colecao === 'doc' && x.id === 'calculadora')?.dados || {}) }; poeAjustes(); marcaAdicional(); };
    // Liga sozinho pela data e hora; depois de tocar na chave, vale a escolha da pessoa até mudar data ou hora.
    const marcaAdicional = () => {
      const m = C.motivoAdicional(f.data.value || R.hojeLocal(), f.hora.value || '12:00', aj);
      f.adicional.checked = !!m; $('#calc-adic', d).textContent = `+${R.dec(aj.noite_pct, aj.noite_pct % 1 ? 1 : 0)}%${m ? ' · ' + m : ' · dia e hora comuns'}`;
    };
    ['data', 'hora'].forEach((n) => f[n].addEventListener('change', () => { marcaAdicional(); mostra(); }));
    f.adicional.addEventListener('change', () => mostra());
    C.EXTRAS.forEach(([k]) => f['ex_' + k].addEventListener('change', () => mostra()));
    $('#calc-salva-aj', d).onclick = async (ev) => {
      const novo = {};
      for (const k of Object.keys(C.AJUSTES_PADRAO)) {
        const v = TEXTO_AJ.includes(k) ? f['aj_' + k].value : R.num(f['aj_' + k].value) ?? 0;
        if (v === '' || v < 0 || (k === 'noite_pct' && v > 200)) return aviso('Confira os valores dos adicionais.', true);
        novo[k] = v;
      }
      const b = ev.currentTarget; b.disabled = true;
      try {
        await D.salvarDoc('calculadora', novo); aj = novo;
        if (_painel) _painel = _painel.filter((x) => !(x.colecao === 'doc' && x.id === 'calculadora')).concat({ colecao: 'doc', id: 'calculadora', dados: novo });
        poeAjustes(); marcaAdicional(); mostra(); $('#calc-ajustes', d).open = false; aviso('Valores salvos');
      } catch (e) { aviso(e.message, true); }
      b.disabled = false;
    };
    poeAjustes(); marcaAdicional();

    // ----- lugares e rota -----
    const limpaPonto = (l) => { l.ponto = null; l.achado.hidden = true; };
    const saida = () => new Date(`${f.data.value || R.hojeLocal()}T${f.hora.value || '12:00'}`);
    // Minutos com o trânsito: já vêm prontos da TomTom; senão, tempo livre × demora dessa hora no seu histórico.
    const comTransito = (r, quando, km = r.km) => (r.previsto ? r.minutos : r.minutos * C.fatorDaHora(base?.fatores, R.hojeLocal(quando), R.horaLocal(quando), km));
    const esperaMin = () => R.num(f.espera.value) || 0;
    const aplicaRota = () => {
      if (!rota) return;
      const ini = saida(), n = rota.trechos.length;
      // Cada trecho entre paradas usa o trânsito da hora em que ele começa.
      const ida = rota.trechos.reduce((s, t) => s + comTransito(t, new Date(ini.getTime() + s * 60000), rota.ida.km), 0);
      rota.minIda = ida; rota.minVolta = comTransito(rota.volta, new Date(ini.getTime() + (ida + esperaMin()) * 60000));
      const iv = f.idavolta.checked;
      const poe = (n, v) => { if (f[n].dataset.mao) return; f[n].value = v; f[n].classList.add('calculado'); };
      poe('km', R.dec(rota.ida.km + (iv ? rota.volta.km : 0), 1));
      poe('minutos', Math.round(ida + (iv ? rota.minVolta : 0)));
      const extra = Math.round(ida - (rota.ida.livre ?? ida));
      dica.textContent = `Ida${n > 1 ? ` com ${n - 1} ${n === 2 ? 'parada' : 'paradas'}` : ''}: ${R.dec(rota.ida.km, 1)} km em ${Math.round(ida)} min${extra > 0 ? ` (${extra} min de trânsito)` : ', sem trânsito a mais'}. `
        + (rota.ida.previsto ? 'Trânsito previsto pela TomTom para essa hora.' : 'Trânsito estimado pelas suas corridas nesse horário.') + (n > 1 ? ' Tempo parado nas paradas: some em Espera.' : '');
      aplicaPedagio();
    };
    // Pedágios da rota: entram sozinhos no preço. Se a pessoa digitar outro valor, vale o dela.
    const OUTROS = 'Minas Gerais|Rio de Janeiro|Paraná|Mato Grosso do Sul';
    const aplicaPedagio = () => {
      const dicaPed = $('#calc-ped', d);
      if (!rota) { dicaPed.textContent = ''; if (!f.pedagio.dataset.mao) f.pedagio.value = ''; return; }
      const conta = f.idavolta.checked || f.volta.checked, lista = (l) => l.map((x) => `${x.nome} ${R.reais(x.valor)}`).join(', ');
      if (rota.trechos.some((t) => !t.linha) || (conta && !rota.volta.linha)) {
        if (!f.pedagio.dataset.mao) f.pedagio.value = '';
        dicaPed.textContent = 'Não consegui verificar os pedágios desta rota. Se tiver, digite o valor.'; return;
      }
      const ida = rota.trechos.flatMap((t) => C.pedagiosDaRota(t.linha, PEDAGIOS)), volta = conta ? C.pedagiosDaRota(rota.volta.linha, PEDAGIOS) : [];
      const todos = [...ida, ...volta], total = todos.reduce((s, x) => s + x.valor, 0);
      if (!f.pedagio.dataset.mao) { f.pedagio.value = total ? R.dec(total, 2) : '0,00'; f.pedagio.classList.add('calculado'); }
      const fora = lugaresDaRota().some((l) => new RegExp(`(${OUTROS})(,|$)`).test(l.ponto?.lugares[l.ponto.i]?.nome || ''));
      dicaPed.textContent = (todos.length ? `${f.pedagio.dataset.mao ? 'Pedágio da rota' : 'Pedágio já somado no preço'}: ${R.reais(total)}. ${ida.length ? (conta ? 'Ida: ' : '') + lista(ida) + '. ' : ''}${volta.length ? 'Volta: ' + lista(volta) + '. ' : ''}` : 'Sem pedágio nesta rota. ')
        + (todos.some((x) => x.estimado) ? 'Há valor estimado: confira. ' : '') + (fora ? 'Só conheço os pedágios do estado de São Paulo: some os dos outros estados. ' : '')
        + (f.pedagio.dataset.mao ? 'Está valendo o valor que você digitou. ' : '') + (todos.length ? `Tarifas conferidas em ${PEDAGIOS_EM.split('-').reverse().join('/')}, sem desconto de tag. Mapa © OpenStreetMap.` : '');
    };
    // Nunca calcular preço com versão antiga: se saiu outra, recarrega e volta com o que foi digitado.
    const camposDoCalculo = () => [...f.elements].filter((e) => e.name && !/^(aj_|cam)/.test(e.name) && (!['km', 'minutos', 'pedagio'].includes(e.name) || e.dataset.mao));
    const estado = () => ({ destinos: paradas.valores(), campos: camposDoCalculo().map((e) => [e.name, e.value, e.checked, e.dataset.mao || '']),
      pontos: lugaresDaRota().filter((l) => l.campo.value.trim()).map((l) => l.ponto && { texto: l.ponto.texto, lugares: [l.ponto.lugares[l.ponto.i]], i: 0 }) });
    const emDia = async (buscar) => {
      const nova = await versaoNova(); if (!nova || !d.contains(f)) return;
      dica.textContent = 'Atualizando o app para a versão nova…';
      await atualiza(nova, { calculo: { ...estado(), buscar, orc: orc?.id } });
    };
    const buscaRota = async (mantem) => {
      const vez = ++buscando, bt = $('#calc-rota', d);
      bt.disabled = true; dica.textContent = 'Buscando a rota…';
      try {
        await emDia(true); if (vez !== buscando) return;
        const ps = [];
        for (const l of lugaresDaRota()) { ps.push(await D.acharLugar(l, buscaRota)); if (vez !== buscando) return; }
        const ini = saida(), r = await D.buscarTrechos(ps, ini, () => vez === buscando);
        if (!r) return;
        const { trechos, ida } = r;
        const fim = new Date(ini.getTime() + (ida.minutos + esperaMin()) * 60000);
        const volta = await D.buscarRota(ps.at(-1), ps[0], fim.toISOString());  // do destino final direto para a origem
        if (vez !== buscando) return;
        rota = { pontos: ps, trechos, ida, volta }; if (mantem !== true) ['km', 'minutos', 'pedagio'].forEach((n) => delete f[n].dataset.mao);
        aplicaRota(); mostra(); mapa.mostra(rota); confereGuia();
      } catch (e) { if (vez === buscando) dica.textContent = e.message; }
      finally { if (vez === buscando) bt.disabled = false; }
    };
    // Endereço ou horário mudou: a rota antiga não vale mais.
    const esqueceRota = () => {
      if (!rota && !buscando) return;
      buscando++; rota = null; $('#calc-rota', d).disabled = false; mapa.some();
      ['km', 'minutos'].forEach((n) => { if (!f[n].dataset.mao) f[n].value = ''; });
      dica.textContent = 'Toque em "Buscar km e tempo" para atualizar.'; aplicaPedagio(); mostra();
    };
    f.origem.addEventListener('input', () => { limpaPonto(origem); esqueceRota(); });
    ['data', 'hora'].forEach((n) => f[n].addEventListener('change', () => { if (rota) { if (rota.trechos.some((t) => t.previsto)) buscaRota(); else { aplicaRota(); mostra(); } } }));
    $('#calc-rota', d).onclick = buscaRota;
    $('#calc-gps', d).onclick = async (ev) => {
      const b = ev.currentTarget; b.disabled = true; dica.textContent = 'Pegando sua localização…';
      try {
        const g = await pegaGps(); const nome = await enderecoDoPonto(g.lat, g.lng).catch(() => null) || 'Onde estou';
        esqueceRota(); f.origem.value = nome; limpaPonto(origem); origem.ponto = { texto: nome, lugares: [{ nome, lat: g.lat, lng: g.lng }], i: 0 }; dica.textContent = 'Origem: onde você está.';
      } catch (e) { dica.textContent = erroGps(e); }
      b.disabled = false;
    };

    // ----- preço -----
    const taxaAtual = () => (f.forma.value === 'avista' ? 0 : Math.min(60, Math.max(0, R.num(f.taxa.value) || 0)));
    const ajustaTaxa = () => {
      const k = f.forma.value;
      $('#vaga-parcelas', d).hidden = k !== 'parcelado'; $('#vaga-taxa', d).hidden = k === 'avista';
      f.taxa.value = R.dec(C.taxaDe(k, +f.parcelas.value), 2);
    };
    const mostra = () => {
      const km = R.num(f.km.value), minutos = R.num(f.minutos.value);
      ultimo = null;
      if (erroBase) res.innerHTML = `<div class="faixa">Não consegui ler o custo do carro no painel: ${esc(erroBase)} <button type="button" class="btn pequeno" id="calc-denovo">Tentar de novo</button></div>`;
      else if (!base) res.innerHTML = '<p class="fraco">Lendo o custo do carro no painel…</p>';
      else if (!base.custo) res.innerHTML = '<div class="faixa">Ainda não há abastecimentos com hodômetro suficientes para saber o custo por km.</div>';
      else if (!(km > 0) || !(minutos > 0)) res.innerHTML = '<p class="fraco">Busque a rota, ou digite km e minutos, para ver o preço.</p>';
      else {
        const iv = f.idavolta.checked, volta = f.volta.checked && !iv;
        const kmBusca = R.num(f.busca.value) || 0;
        const soma = C.EXTRAS.reduce((s, [k]) => s + (f['ex_' + k].checked ? aj[k] : 0), 0);
        const com = (nivel) => C.calculaPreco({
          km, minutos, kmBusca, minBusca: kmBusca * minutos / km,  // mesma velocidade da corrida
          kmVolta: volta ? (f.km.dataset.mao || !rota ? km : rota.volta.km) : 0, minVolta: volta ? (f.minutos.dataset.mao || !rota ? minutos : rota.minVolta) : 0,
          espera: esperaMin(), pedagio: R.num(f.pedagio.value) || 0, taxa: taxaAtual(), adicional: f.adicional.checked ? aj.noite_pct : 0, precoMinimo: aj.minimo, extras: soma, custo: base.custo, lucroAlvo: base.faixas[nivel],
        });
        const nivel = f.nivel.value, r = com(nivel), nomeNivel = C.NIVEIS.find(([k]) => k === nivel)[1];
        ultimo = { r, km, minutos };
        const ref = C.referenciaApps(base.dados.corridas, km, R.hojeLocal());
        const li = (a, b, c = '') => `<li class="${c}"><span>${a}</span><b>${b}</b></li>`;
        const porque = { km: 'O que definiu o preço foram os km rodados.', tempo: `O que definiu o preço foi o tempo (trânsito e espera): sua hora vale ${R.reais(r.valorHora)}.`, painel: `O que definiu o preço foi o mínimo para sair ${nomeNivel} no painel, que já conta a sua média de km sem passageiro.`, minimo: 'Valeu o seu valor mínimo.' }[r.regra]
          + (r.valorAdicional ? ` Inclui ${R.reais(r.valorAdicional)} do adicional de noite, domingo ou feriado.` : '') + (r.extras ? ` Inclui ${R.reais(r.extras)} de extras.` : '');
        res.innerHTML = `<div class="calc-preco"><div class="rotulo">Cobrar ${esc(FORMAS.find(([k]) => k === f.forma.value)[1].toLowerCase())}${f.forma.value === 'parcelado' ? ` em ${f.parcelas.value}x` : ''}</div>
            <div class="valor num">${R.reais(r.preco)}</div><span class="selo exc n-${nivel}">${nomeNivel} · ${Math.floor(r.margem * 100 + 1e-6)}% de lucro</span></div>
          <div class="grade-3 calc-op">${[['Pix/dinheiro', r.opcoes.avista], ['Débito', r.opcoes.debito], ['Crédito', r.opcoes.credito]].map(([n, v]) => `<div class="metrica"><div class="rotulo">${n}</div><div class="valor">${R.reais(v).replace(',00', '')}</div></div>`).join('')}</div>
          <p class="fraco calc-niveis">Nesta forma de pagamento: ${C.NIVEIS.map(([k, n]) => `${n.toLowerCase()} <b>${R.reais(com(k).preco).replace(',00', '')}</b>`).join(' · ')}</p>
          <ul class="calc-contas">
            ${li('Combustível', '− ' + R.reais(r.combustivel))}
            ${li('Manutenção, IPVA e seguro', '− ' + R.reais(r.custoCarro - r.combustivel))}
            ${r.pedagio ? li('Pedágio (repassado sem lucro)', '− ' + R.reais(r.pedagio)) : ''}
            ${r.valorTaxa ? li(`Maquininha (${R.dec(taxaAtual(), 2)}%)`, '− ' + R.reais(r.valorTaxa)) : ''}
            ${li('Sobra para você', R.reais(r.lucro), 'tot')}
            ${li('Por hora ocupada', R.reais(r.lucroHora))}
          </ul>
          <p class="fraco">${R.dec(r.kmTotal, 1)} km e ${R.duracaoCurta(r.minTotal * 60000)} no total. ${porque}${base.emprestado ? ` ${esc(base.nome)} ainda tem poucos dados: usei o custo do ${esc(base.emprestado)}.` : ''}</p>
          ${ref ? `<p class="calc-ref">Para comparar: numa corrida deste tamanho, o passageiro costuma pagar cerca de <b>${R.reais(ref.valor)}</b> na Uber ou 99 (${ref.n} corridas suas no último ano, sem contar a volta vazia).</p>` : ''}`;
      }
      $('#calc-denovo', d)?.addEventListener('click', carregaBase);
      $('#calc-copiar', d).disabled = $('#calc-guardar', d).disabled = $('#calc-lancar', d).disabled = !ultimo;
    };
    const orcamento = () => ({ data: f.data.value || R.hojeLocal(), hora: f.hora.value, origem: f.origem.value.trim(), idavolta: f.idavolta.checked, km: ultimo.km, minutos: Math.round(ultimo.minutos), espera: esperaMin(),
      preco: ultimo.r.preco, liquido: ultimo.r.liquido, pedagio: ultimo.r.pedagio, forma: f.forma.value, parcelas: +f.parcelas.value, nivel: f.nivel.value, veiculo_id: f.veiculo_id?.value || veiculoPadrao(), buscar: !!rota, ...estado() });
    $('#calc-copiar', d).onclick = () => copia(textoOrcamento(orcamento()));
    $('#calc-guardar', d).onclick = () => formGuardar({ ...orc, ...orcamento() });
    $('#calc-lancar', d).onclick = () => {
      if (orc) return lancaOrcamento({ ...orc, ...orcamento() });
      const { r, km, minutos } = ultimo, cartao = f.forma.value !== 'avista';
      // Com cartão, o ganho é o que sobra depois da taxa; o que o passageiro pagou vai no campo próprio.
      formCorrida({ app: 'Particular', data: f.data.value, inicio: f.hora.value, fim: R.somaHora(f.hora.value, minutos), minutos: Math.round(minutos), km, valor: r.liquido, pago_usuario: cartao ? r.preco : null,
        pedagio: r.pedagio, pagamento: cartao ? 'Cartão' : 'Pix', origem: f.origem.value.trim(), ...paraBanco(paradas.valores()), veiculo_id: f.veiculo_id?.value || veiculoPadrao(),
        rotaPronta: rota && { ...rota, fatores: base?.fatores, lugares: lugaresDaRota().map((l) => l.ponto) } });
    };
    f.km.addEventListener('input', () => { f.km.dataset.mao = '1'; f.km.classList.remove('calculado'); });
    f.minutos.addEventListener('input', () => { f.minutos.dataset.mao = '1'; f.minutos.classList.remove('calculado'); });
    f.querySelectorAll('[name=forma],[name=parcelas]').forEach((i) => i.addEventListener('change', () => { ajustaTaxa(); mostra(); }));
    f.idavolta.addEventListener('change', () => { f.volta.closest('label').hidden = f.idavolta.checked; aplicaRota(); mostra(); });
    f.volta.addEventListener('change', () => { aplicaPedagio(); mostra(); });
    f.pedagio.addEventListener('input', () => { f.pedagio.dataset.mao = '1'; f.pedagio.classList.remove('calculado'); aplicaPedagio(); });
    f.querySelectorAll('[name=nivel]').forEach((i) => i.addEventListener('change', mostra));
    f.espera.addEventListener('input', aplicaRota);
    f.veiculo_id?.addEventListener('change', () => { montaBase(); mostra(); });
    ['km', 'minutos', 'busca', 'espera', 'pedagio', 'taxa'].forEach((n) => f[n].addEventListener('input', mostra));
    if (inicial) {  // voltou de uma atualização do app: repõe o que estava preenchido
      paradas.define(inicial.destinos);
      lugaresDaRota().forEach((l, i) => { l.ponto = inicial.pontos?.[i] || null; });
      const repoe = (so) => inicial.campos.forEach(([n, v, marcado, mao]) => {
        if (so && n !== so) return;
        const e = [...f.elements].find((x) => x.name === n && (x.type !== 'radio' || x.value === v)); if (!e) return;
        if (e.type === 'radio' || e.type === 'checkbox') e.checked = marcado; else e.value = v;
        if (mao) e.dataset.mao = mao;
      });
      repoe(); f.volta.closest('label').hidden = f.idavolta.checked; ajustaTaxa(); repoe('taxa'); mostra();
      carregaBase().then(() => { if (d.contains(f)) { repoe('adicional'); mostra(); } });
      if (inicial.buscar) buscaRota(true);
    } else { ajustaTaxa(); mostra(); carregaBase(); emDia(false); }
  });
}

// ---------- orçamentos guardados ----------
async function copia(t) { try { await navigator.clipboard.writeText(t); aviso('Orçamento copiado'); } catch { aviso('O aparelho não deixou copiar.', true); } }
// A corrida apagada não conta: o orçamento volta a ficar em aberto.
const corridaDo = (o) => (o.corrida_id ? E.corridas.find((c) => c.id === o.corrida_id) : null);
const orcAbertos = () => E.orcamentos.filter((o) => !corridaDo(o)).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
const orcLinha = (o) => `<li data-orc="${esc(o.id)}"><div class="ic corrida">${I.pessoa}</div>
  <div class="det"><div class="t">${esc(o.cliente)}</div><div class="o">${esc([`${dataCurta(o.data)} às ${o.hora || '—'}${o.data < R.hojeLocal() ? ' (já passou)' : ''}`, [o.origem, ...(o.destinos || [])].filter(Boolean).join(' → ')].filter(Boolean).join(' · '))}</div>${etiquetas(o.tags)}</div>
  <div class="tot">${O.reais(o.preco)}</div></li>`;
let todosOrc = false;
function cartaoOrcamentos() {
  const l = orcAbertos(); if (!l.length) return '';
  const vis = todosOrc ? l : l.slice(0, 4);
  return `<section class="cartao" id="orcamentos"><div class="linha"><h3>Orçamentos em aberto</h3>${vis.length < l.length ? `<button class="btn pequeno fantasma" id="orc-todos">Ver todos (${l.length})</button>` : ''}</div><ul class="lista">${vis.map(orcLinha).join('')}</ul></section>`;
}
function ligarOrcamentos() {
  app.querySelectorAll('[data-orc]').forEach((li) => { li.onclick = () => verOrcamento(E.orcamentos.find((o) => o.id === li.dataset.orc)); });
  $('#orc-todos', app)?.addEventListener('click', () => { todosOrc = true; render(); });
}
// o: orçamento montado no Tarifômetro (com id quando já estava guardado).
function formGuardar(o) {
  const clientes = [...new Set([...E.orcamentos, ...E.corridas].map((x) => x.cliente).filter(Boolean))].sort();
  abrir2(`<form class="pilha" novalidate data-guia="guardar"><h2>Guardar orçamento</h2>
    <p class="mudo">${esc(R.reais(o.preco))} para ${esc(nomeDia(o.data))}, às ${esc(o.hora || '—')}.</p>
    ${campo('Cliente', `<input name="cliente" list="orc-clientes" autocomplete="off" maxlength="60" value="${esc(o.cliente || '')}">`)}
    <datalist id="orc-clientes">${clientes.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
    ${campo('WhatsApp com DDD (opcional)', `<input name="telefone" type="tel" inputmode="tel" autocomplete="off" maxlength="20" placeholder="(11) 90000-0000" value="${esc(o.telefone || '')}">`)}
    <div id="tags"></div>
    <div class="acoes"><button type="button" class="btn fantasma" id="g-cancela">Cancelar</button><button class="btn primario" id="g-ok">Guardar</button></div></form>`, (d) => {
    const f = $('form', d);
    const tags = campoTags(d, 'orcamentos', o.tags || (o.idavolta ? ['Ida e volta'] : []));
    $('#g-cancela', d).onclick = fechar2;
    f.cliente.addEventListener('change', () => { const c = E.orcamentos.find((x) => x.telefone && x.cliente === f.cliente.value.trim()); if (c && !f.telefone.value) f.telefone.value = c.telefone; });
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const cliente = f.cliente.value.trim(), telefone = f.telefone.value.trim();
      if (!cliente) return aviso('Informe o nome do cliente.', true);
      if (telefoneBR(telefone) === null) return aviso('Confira o WhatsApp: use o DDD e o número.', true);
      const b = $('#g-ok', d); b.disabled = true;
      try {
        const s = await D.guardar('orcamento', { ...o, cliente, telefone, tags: tags.valores(), criado_em: o.criado_em || new Date().toISOString() });
        await recarregar().catch(() => { E.orcamentos = E.orcamentos.filter((x) => x.id !== s.id).concat(s); });
        fechar2(); render(); verOrcamento(s); aviso('Orçamento guardado');
      } catch (e) { aviso(e.message, true); b.disabled = false; }
    };
  });
}
function lancaOrcamento(o) {
  const cartao = o.forma !== 'avista';
  formCorrida({ app: 'Particular', data: o.data, inicio: o.hora, km: o.km, minutos: minPrevisto(o), valor: o.liquido, pago_usuario: cartao ? o.preco : null, pedagio: o.pedagio,
    pagamento: cartao ? 'Cartão' : 'Pix', cliente: o.cliente, origem: o.origem, ...paraBanco(o.destinos || []), veiculo_id: o.veiculo_id, tags: o.tags, orc: o });
}
function verOrcamento(o) {
  if (!o) return;
  const c = corridaDo(o), texto = textoOrcamento(o), x = c && compara(o, c);
  const li = (n, l, fmt) => `<li><span>${n}</span><b>${l ? `${fmt(l.previsto)} → ${fmt(l.real)} (${pct(l.dif)})` : 'não medido'}</b></li>`;
  abrir(`<div class="pilha" data-guia="orcamento"><h2>${esc(o.cliente)}</h2>
    <p class="orc-texto">${esc(O.texto(texto))}</p>
    ${c ? `<h3>Orçado x real</h3><ul class="calc-contas">${li('Km', x.km, (v) => R.dec(v, 1))}${li('Tempo', x.min, (v) => R.duracaoCurta(v * 60000))}</ul>
      ${x.km && x.min ? '' : '<p class="fraco">Para medir, informe na corrida o km do hodômetro e o horário de início e fim.</p>'}
      <button type="button" class="btn largo" id="o-corrida">Abrir a corrida lançada</button>`
    : `<a class="btn primario largo" id="o-whats" target="_blank" rel="noopener">Enviar pelo WhatsApp</a>
      <div class="grade-2"><button type="button" class="btn" id="o-copia">Copiar texto</button><button type="button" class="btn" id="o-abre">Abrir no Tarifômetro</button></div>
      <button type="button" class="btn largo" id="o-lanca">Lançar como corrida</button>`}
    <div class="acoes"><button type="button" class="btn perigo esq" id="o-apaga">Apagar</button><button type="button" class="btn fantasma" id="cancelar">Fechar</button></div></div>`, (d) => {
    $('#cancelar', d).onclick = fechar;
    if (c) $('#o-corrida', d).onclick = () => editar('corrida', c.id);
    else {
      $('#o-whats', d).href = linkWhats(o.telefone, texto);
      $('#o-copia', d).onclick = () => copia(texto);
      $('#o-abre', d).onclick = () => formCalculo({ ...o, orc: o.id });
      $('#o-lanca', d).onclick = () => lancaOrcamento(o);
    }
    $('#o-apaga', d).onclick = async () => {
      if (!await confirmar('Apagar orçamento?', c ? 'A corrida lançada continua. Só o orçamento e a comparação serão apagados.' : 'O orçamento será apagado e não dá para desfazer.', 'Apagar')) return;
      try { await D.tirar('orcamento', o.id); await recarregar(); render(); aviso('Apagado'); } catch (e) { aviso(e.message, true); }
    };
  });
}
function cartaoReal() {
  const l = E.orcamentos.map((o) => ({ o, c: corridaDo(o) })).filter((x) => x.c).map((x) => ({ ...x, r: compara(x.o, x.c) })).sort((a, b) => b.c.data.localeCompare(a.c.data));
  if (!l.length) return '';
  const s = resumoReal(l.map((x) => x.r)), frase = (n, t) => (t ? `<b>${n}: ${pct(t.dif)}</b> em ${t.n} ${t.n === 1 ? 'corrida' : 'corridas'}` : `${n}: ainda sem medição`);
  return `<section class="cartao"><h3>Orçado x real</h3><p class="mudo">Real comparado com o previsto. ${frase('Km', s.km)}. ${frase('Tempo', s.min)}.</p>
    <ul class="lista">${l.slice(0, 10).map(({ o, c, r }) => `<li data-orc="${esc(o.id)}"><div class="ic corrida">${I.pessoa}</div><div class="det"><div class="t">${esc(o.cliente)} · ${esc(dataCurta(c.data))}</div>
      <div class="o">${r.km ? `${R.dec(r.km.previsto, 1)} → ${R.dec(r.km.real, 1)} km` : 'km não medido'} · ${r.min ? `${Math.round(r.min.previsto)} → ${Math.round(r.min.real)} min` : 'tempo não medido'}</div></div>
      <div class="tot">${r.km ? pct(r.km.dif) : '—'}<small>${r.min ? 'tempo ' + pct(r.min.dif) : ''}</small></div></li>`).join('')}</ul></section>`;
}
// Que tipo de pedido vira corrida.
function cartaoOrcTags() {
  const l = T.contaOrcamentos(E.orcamentos.map((o) => ({ tags: o.tags, fechou: !!corridaDo(o) }))); if (!l.length) return '';
  return `<section class="cartao" id="orc-tags"><h3>Orçamentos por tag</h3><p class="mudo">Quantos orçamentos guardados viraram corrida.</p>
    <ul class="calc-contas">${l.map((x) => `<li><span>${esc(x.tag)}</span><b>${x.fechados} de ${x.total} (${Math.round(x.fechados / x.total * 100)}%)</b></li>`).join('')}</ul></section>`;
}
function formLugar(l) {
  abrir(`<form class="pilha" novalidate data-guia="lugar"><h2>Lugar salvo</h2>${campo('Nome', `<input name="nome" maxlength="60" value="${esc(l.nome)}">`)}
    <p class="mudo">${esc(l.endereco || '')} <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${+l.lat},${+l.lng}">Ver no Google Maps</a></p>
    <p class="fraco">Para mudar o ponto, use este nome no Tarifômetro, arraste o pino e salve de novo.</p>
    <div id="tags"></div>
    <div class="acoes"><button type="button" class="btn perigo esq" id="apagar">Apagar</button><button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario">Salvar</button></div></form>`, (d) => {
    const f = $('form', d);
    const tags = campoTags(d, 'lugares', l.tags);
    $('#cancelar', d).onclick = fechar;
    $('#apagar', d).onclick = async () => {
      if (!await confirmar('Apagar lugar?', `"${l.nome}" sai da lista. As corridas já lançadas não mudam.`, 'Apagar')) return;
      try { await D.tirar('lugar', l.id); await recarregar(); render(); aviso('Apagado'); } catch (e) { aviso(e.message, true); }
    };
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const nome = f.nome.value.trim();
      if (!nome) return aviso('Informe o nome do lugar.', true);
      if (E.lugares.some((x) => x.id !== l.id && mesmoNome(x.nome, nome))) return aviso('Já existe um lugar com esse nome.', true);
      try { await D.guardar('lugar', { ...l, nome, tags: tags.valores() }); await recarregar(); fechar(); render(); aviso('Alterado'); } catch (e) { aviso(e.message, true); }
    };
  });
}

// Quantidade do item: inteira em "un", com 3 casas em kg e L.
const attrQtd = (un) => (R.unidadeItem(un) === 'un' ? 'min="1" step="1" inputmode="numeric"' : 'min="0" step="0.001" inputmode="decimal" placeholder="0,000"');
const selUnidade = (attr, un, estilo = 'padding-inline:6px') => `<select ${attr} aria-label="Unidade" style="${estilo}">${R.UNIDADES.map((u) => `<option ${u === R.unidadeItem(un) ? 'selected' : ''}>${u}</option>`).join('')}</select>`;
// Ao trocar de unidade, o "1" padrão não vira "1 kg": o campo fica vazio para a pessoa digitar o peso.
function trocaUnidade(inp, un) {
  const conta = un === 'un';
  inp.step = conta ? '1' : '0.001'; inp.min = conta ? '1' : '0'; inp.inputMode = conta ? 'numeric' : 'decimal'; inp.placeholder = conta ? '' : '0,000';
  if (conta) inp.value = R.qtdItem(inp.value, 'un'); else if (inp.value === '1') inp.value = '';
}

function formDespesa(x = null) {
  const vId = x?.veiculo_id || veiculoPadrao();
  // Alimentação grava como "Alimentação: Comida" ou "Alimentação: Bebida".
  const [tipoBase, sub] = String(x?.tipo || 'Manutenção').split(': ');
  abrir(`<form class="pilha" novalidate data-guia="despesa"><h2>${x ? 'Editar despesa' : 'Despesa'}</h2>
    ${campo('Tipo', chips('tipo', R.TIPOS_DESPESA, tipoBase))}
    <div id="bloco-alim" class="pilha">${campo('Alimentação', chips('alim', R.ALIMENTACAO, sub || 'Comida'))}
      <div class="campo" id="itens-alim"><span>Itens</span><div class="pilha" id="ia-linhas" style="gap:6px"></div><button type="button" class="btn pequeno fantasma" id="ia-add" style="margin-top:6px">+ Item</button></div>
      ${x ? '' : `<div class="fotos"><span>Preencher pela nota fiscal</span><label class="btn pequeno largo">${I.camera} Foto da nota<input type="file" accept="image/*" capture="environment" data-nota hidden></label><div class="dica" id="dica-nota"></div><div id="itens-nota"></div></div>`}</div>
    <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${x?.data || R.hojeLocal()}">`)}${campo('Hora', `<input type="time" name="hora" value="${x ? horaDespesa(x) : R.horaLocal(new Date())}">`)}</div>
    ${campo('Valor R$', `<input name="valor" inputmode="numeric" data-moeda required value="${x?.valor != null ? R.dec(x.valor, 2) : ''}">`)}
    ${campo('Descrição', `<input name="descricao" placeholder="ex.: troca de pastilhas" value="${esc(x?.descricao || '')}">`)}
    <div id="tags"></div>
    <div id="comps"></div>
    <details class="mais" ${x?.odometro || x?.local ? 'open' : ''}><summary>Mais detalhes</summary><div class="pilha">
      ${selVeiculo(vId)}
      ${campo('Odômetro (km)', `<input name="odometro" inputmode="numeric" value="${x?.odometro ?? ''}">`)}
      ${campo('Local / oficina', `<input name="local" value="${esc(x?.local || '')}">`)}
    </div></details>
    ${rodape(x)}</form>`, (d) => {
    const f = $('form', d), comps = comprovantes($('#comps', d), x?.id);
    const ajusta = () => { $('#bloco-alim', d).hidden = f.querySelector('input[name=tipo]:checked')?.value !== 'Alimentação'; };
    f.querySelectorAll('input[name=tipo]').forEach((i) => i.addEventListener('change', ajusta)); ajusta();
    // Trocar o tipo troca as tags que vieram com ele; as que a pessoa pôs ficam.
    const tipoAtual = () => { const t = f.querySelector('input[name=tipo]:checked')?.value; return t === 'Alimentação' ? `Alimentação: ${f.querySelector('input[name=alim]:checked')?.value || 'Comida'}` : t; };
    let tipoTags = tipoAtual();
    const tags = campoTags(d, 'despesas', x ? x.tags : T.padrao(tipoTags), true);
    const tagsPara = (tipo) => { const de = T.padrao(tipoTags); return T.limpa([...T.padrao(tipo), ...tags.valores().filter((t) => !de.includes(t))]); };
    const trocaTags = () => { const t = tipoAtual(); if (t !== tipoTags) { tags.define(tagsPara(t)); tipoTags = t; } };
    f.querySelectorAll('input[name=tipo], input[name=alim]').forEach((i) => i.addEventListener('change', trocaTags));
    // ----- itens da alimentação à mão (quantidade + unidade + tipo); escreve a descrição "2× Salgado, 0,206 kg Doce" -----
    const iaBox = $('#ia-linhas', d);
    const catAtual = () => f.querySelector('input[name=alim]:checked')?.value || 'Comida';
    const listaTipos = () => (catAtual() === 'Bebida' ? R.TIPOS_BEBIDA : R.TIPOS_COMIDA);
    let iaExtra = [];  // partes da descrição que não são tipo conhecido (ficam no fim)
    const iaLinha = (q = 1, t = '', un = 'un') => {
      const el = document.createElement('div'); el.className = 'ia-linha'; el.style.cssText = 'display:grid;grid-template-columns:5em 4.4em 1fr auto;gap:6px;align-items:center';
      const ops = [...new Set([...listaTipos(), ...(t ? [t] : [])])];
      el.innerHTML = `<input type="number" ${attrQtd(un)} data-ia="q" value="${q ?? ''}" aria-label="Quantidade" style="text-align:center;padding-inline:6px">
        ${selUnidade('data-ia="u"', un)}
        <select data-ia="t"><option value="">tipo…</option>${ops.map((o) => `<option ${o === t ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
        <button type="button" class="btn pequeno fantasma" aria-label="Tirar item">✕</button>`;
      $('button', el).onclick = () => { el.remove(); iaEscreve(); };
      $('[data-ia=u]', el).addEventListener('input', (ev) => trocaUnidade($('[data-ia=q]', el), ev.target.value));
      el.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', iaEscreve));
      iaBox.appendChild(el);
    };
    const iaEscreve = () => {
      const partes = [...iaBox.querySelectorAll('.ia-linha')].map((el) => {
        const t = $('[data-ia=t]', el).value;
        return t ? R.textoItem($('[data-ia=q]', el).value, $('[data-ia=u]', el).value, t) : null;
      }).filter(Boolean);
      f.descricao.value = [...partes, ...iaExtra].join(', ');
    };
    const iaMonta = () => {
      iaBox.innerHTML = ''; iaExtra = [];
      for (const { q, un, tipo, texto } of R.leItens(f.descricao.value)) {
        // aceita um nome depois do tipo: "0,206 kg Doce (Carolina)"
        if ([...R.TIPOS_COMIDA, ...R.TIPOS_BEBIDA].includes(tipo.replace(/\s*\(.*\)$/, ''))) iaLinha(q, tipo, un); else iaExtra.push(texto);
      }
      if (!iaBox.children.length) iaLinha();
    };
    $('#ia-add', d).onclick = () => { iaLinha(); };
    f.querySelectorAll('input[name=alim]').forEach((r) => r.addEventListener('change', () => { if (!$('#itens-alim', d).hidden) { iaEscreve(); iaMonta(); } }));
    iaMonta();
    // ----- nota fiscal de alimentação -----
    let nota = null;  // { itens: [{descricao, categoria, tipo, valor, duvida}], valor }
    const boxItens = $('#itens-nota', d), dicaN = $('#dica-nota', d);
    const opcoesTipo = (cat, sel) => `<option value="">tipo…</option>${(cat === 'Bebida' ? R.TIPOS_BEBIDA : R.TIPOS_COMIDA).map((t) => `<option ${t === sel ? 'selected' : ''}>${t}</option>`).join('')}`;
    const resumoNota = () => {
      if (!nota) return;
      const faltam = nota.itens.filter((i) => !i.categoria).length;
      const g = R.agrupaAlimentos(nota.itens.filter((i) => i.categoria), nota.valor);
      const cats = Object.keys(g);
      if (cats.length === 1) { const c = f.querySelector(`input[name=alim][value="${cats[0]}"]`); if (c) { c.checked = true; trocaTags(); } }
      const sep = $('#sep-nota', d);
      if (sep) sep.closest('label').hidden = cats.length < 2;
      $('#res-nota', d).textContent = faltam ? `Falta dizer o que é ${faltam === 1 ? '1 item' : faltam + ' itens'} marcado${faltam === 1 ? '' : 's'} com "?".`
        : cats.map((c) => `${c}: ${R.reais(g[c].valor)}${g[c].tipos.length ? ' (' + g[c].tipos.join(', ') + ')' : ''}`).join(' · ');
      if (!faltam && cats.length === 1) f.descricao.value = g[cats[0]].tipos.join(', ');
    };
    const montaItens = () => {
      boxItens.innerHTML = `<ul class="lista itens-nota">${nota.itens.map((i, k) => `<li class="${i.duvida ? 'duvida' : ''}"><div class="it-desc"><b>${i.duvida ? '? ' : ''}${esc(i.descricao)}</b><span style="display:flex;gap:6px;align-items:center"><input type="number" ${attrQtd(i.unidade)} data-q="${k}" value="${R.qtdItem(i.quantidade, i.unidade) ?? ''}" aria-label="Quantidade" style="width:5.6em;min-height:38px;padding:2px 6px;text-align:center">${selUnidade(`data-u="${k}"`, i.unidade, 'width:auto;min-height:38px;padding:2px 6px')}<b style="margin-left:auto">${i.valor != null ? R.reais(i.valor) : ''}</b></span></div>
          <div class="it-esc"><div class="chips">${['Comida', 'Bebida'].map((c) => `<label><input type="radio" name="cat${k}" value="${c}" ${i.categoria === c ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div>
          <select data-k="${k}" ${i.categoria ? '' : 'hidden'}>${opcoesTipo(i.categoria, i.tipo)}</select></div></li>`).join('')}</ul>
        <label class="chave" hidden><span>Lançar comida e bebida separadas</span><input type="checkbox" id="sep-nota" checked></label>
        <div class="fraco" id="res-nota"></div>`;
      nota.itens.forEach((i, k) => {
        boxItens.querySelectorAll(`input[name=cat${k}]`).forEach((r) => r.addEventListener('change', () => {
          i.categoria = r.value; i.tipo = null;
          const sel = boxItens.querySelector(`select[data-k="${k}"]`); sel.innerHTML = opcoesTipo(i.categoria, null); sel.hidden = false;
          resumoNota();
        }));
      });
      boxItens.querySelectorAll('input[data-q]').forEach((q) => q.addEventListener('input', () => { const i = nota.itens[+q.dataset.q]; i.quantidade = R.qtdItem(q.value, i.unidade); resumoNota(); }));
      boxItens.querySelectorAll('select[data-u]').forEach((s) => s.addEventListener('change', () => {
        const i = nota.itens[+s.dataset.u], q = boxItens.querySelector(`input[data-q="${s.dataset.u}"]`);
        i.unidade = s.value; trocaUnidade(q, s.value); i.quantidade = R.qtdItem(q.value, s.value); resumoNota();
      }));
      boxItens.querySelectorAll('select[data-k]').forEach((sel) => sel.addEventListener('change', () => { nota.itens[+sel.dataset.k].tipo = sel.value || null; resumoNota(); }));
      resumoNota();
    };
    d.querySelector('input[data-nota]')?.addEventListener('change', async (ev) => {
      const inp = ev.target, arq = inp.files?.[0]; inp.value = ''; if (!arq) return;
      dicaN.textContent = 'Lendo a nota…'; boxItens.innerHTML = ''; inp.closest('label').setAttribute('aria-disabled', 'true');
      try {
        const l = await D.lerNotaAlimentacao(await preparaFoto(arq));
        if (l.data && /^\d{4}-\d{2}-\d{2}$/.test(l.data)) f.data.value = l.data;
        if (l.hora && /^\d{2}:\d{2}/.test(l.hora)) f.hora.value = l.hora.slice(0, 5);
        if (l.valor != null) f.valor.value = R.dec(l.valor, 2);
        if (l.estabelecimento) { f.local.value = l.estabelecimento; f.local.closest('details').open = true; }
        const itens = (l.itens || []).filter((i) => i.categoria !== 'Outro').map((i) => ({ ...i, unidade: R.unidadeItem(i.unidade), duvida: !i.categoria }));
        if (!itens.length) { dicaN.textContent = 'Não achei os itens na nota. Preencha à mão.' + (l.observacao ? ' ' + l.observacao : ''); return; }
        nota = { itens, valor: l.valor }; $("#itens-alim", d).hidden = true;
        const nd = itens.filter((i) => i.duvida).length;
        dicaN.textContent = (nd ? `Não entendi ${nd === 1 ? '1 item' : nd + ' itens'} da nota: diga se é comida ou bebida.` : 'Lido. Confira os itens antes de salvar.') + (l.observacao ? ' ' + l.observacao : '');
        montaItens();
      } catch (e) { dicaN.textContent = e.message; }
      finally { inp.closest('label').removeAttribute('aria-disabled'); }
    });
    ligarRodape(d, 'despesa', x, async (r) => {
      if (r.tipo === 'Alimentação' && nota) {
        if (nota.itens.some((i) => !i.categoria)) { aviso('Diga se cada item marcado com "?" é comida ou bebida.', true); return null; }
        const g = R.agrupaAlimentos(nota.itens, R.num(r.valor) ?? nota.valor);
        const cats = Object.keys(g);
        const base = { data: r.data, hora: r.hora || null, veiculo_id: r.veiculo_id || vId || null, odometro: R.num(r.odometro) != null ? Math.round(R.num(r.odometro)) : null, local: r.local?.trim() || null };
        if (!r.data) { aviso('Informe a data.', true); return null; }
        if (cats.length > 1 && $('#sep-nota', d)?.checked) {
          // grava a bebida aqui e devolve a comida para o salvamento normal
          await D.salvar('despesas', { ...base, tipo: 'Alimentação: Bebida', tags: tagsPara('Alimentação: Bebida'), valor: g.Bebida.valor, descricao: g.Bebida.tipos.join(', ') || null });
          return { ...base, tipo: 'Alimentação: Comida', tags: tagsPara('Alimentação: Comida'), valor: g.Comida.valor, descricao: g.Comida.tipos.join(', ') || null };
        }
        const cat = cats.length === 1 ? cats[0] : (r.alim || 'Comida');
        const tipos = [...new Set(Object.values(g).flatMap((x) => x.tipos))];
        return { ...base, tipo: 'Alimentação: ' + cat, tags: tags.valores(), valor: R.num(r.valor) ?? nota.valor, descricao: r.descricao?.trim() || tipos.join(', ') || null };
      }
      if (r.tipo === 'Alimentação') r.tipo = 'Alimentação: ' + (r.alim || 'Comida');
      const valor = R.num(r.valor);
      if (!r.data || valor == null) { aviso('Informe a data e o valor.', true); return null; }
      return {
        tipo: r.tipo, data: r.data, hora: r.hora || null, valor, descricao: r.descricao?.trim() || null, veiculo_id: r.veiculo_id || vId || null,
        odometro: R.num(r.odometro) != null ? Math.round(R.num(r.odometro)) : null, local: r.local?.trim() || null, tags: tags.valores(),
      };
    }, (salvo) => comps.salva(salvo.id));
  });
}

function formVeiculo(x = null) {
  const motor = x?.motor || 'Flex';
  abrir(`<form class="pilha" novalidate data-guia="veiculo"><h2>${x ? 'Editar veículo' : 'Novo veículo'}</h2>
    ${campo('Nome', `<input name="nome" required placeholder="ex.: Versa Vermelho" value="${esc(x?.nome || '')}">`)}
    ${campo('Placa', `<input name="placa" autocapitalize="characters" value="${esc(x?.placa || '')}">`)}
    ${campo('Motor', chips('motor', R.MOTORES, R.MOTORES.includes(motor) ? motor : 'Flex'))}
    <div class="fraco" id="dica-motor"></div>
    <div id="bloco-comb">${campo('Combustível usual', `<select name="combustivel_padrao">${opcoes(R.COMBUSTIVEIS, x?.combustivel_padrao || 'Etanol')}</select>`)}</div>
    <label class="chave"><span>Em uso</span><input type="checkbox" name="ativo" ${x?.ativo === false ? '' : 'checked'}></label>
    <div class="acoes"><button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario" id="salvar">Salvar</button></div></form>`, (d) => {
    const f = $('form', d);
    const ajusta = () => {
      const m = f.querySelector('input[name=motor]:checked')?.value;
      $('#bloco-comb', d).hidden = m === 'Elétrico';
      $('#dica-motor', d).textContent = m === 'Elétrico' ? 'Lançamentos deste carro viram recargas (kWh, R$/kWh e km/kWh).'
        : m === 'Híbrido plug-in' ? 'Na hora de lançar, escolha entre combustível e recarga na tomada.'
        : m === 'Híbrido' ? 'Híbrido sem tomada: lança só combustível; o km/L já inclui a ajuda do motor elétrico.' : '';
    };
    f.querySelectorAll('input[name=motor]').forEach((i) => i.addEventListener('change', ajusta)); ajusta();
    $('#cancelar', d).onclick = fechar;
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const r = leForm(ev.target);
      if (!r.nome?.trim()) return aviso('Informe o nome do veículo.', true);
      try {
        await D.salvar('veiculos', { ...(x?.id ? { id: x.id } : {}), nome: r.nome.trim(), placa: r.placa?.trim().toUpperCase() || null,
          combustivel_padrao: r.motor === 'Elétrico' ? R.ELETRICO : r.combustivel_padrao, motor: r.motor, ativo: !!r.ativo });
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
  tutorial.parar();
  app.innerHTML = `<div class="login"><form class="cartao pilha" id="login">
      <img src="assets/marca.png" alt=""><h1 class="wordmark"><img src="assets/wordmark.png" alt="dryver"><small>CONTROLE DE ABASTECIMENTO</small></h1>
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
    tutorial.iniciar(E.usuario).then(confereGuia);
    await recarregar();
    render();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="login"><div class="cartao pilha"><h2>Não foi possível abrir</h2><p class="mudo">${esc(e.message)}</p><button class="btn primario largo" onclick="location.reload()">Tentar de novo</button></div></div>`;
  }
}
D.aoMudarSessao((ev) => { if (ev === 'PASSWORD_RECOVERY') formSenha(); if (ev === 'SIGNED_OUT') telaLogin(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && E.usuario) recarregar().then(render).catch(() => {}); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
iniciar().then(() => { const e = retoma(); if (e?.calculo && E.usuario) formCalculo(e.calculo); else confereVersao(); });
atendePedidos();
