// Tutorial guiado no painel: mesmo motor, mesmos textos e mesma lista do que já foi visto que o site (../js/tutorial.js).
import { criaTutorial } from '../js/tutorial.js';
import { GUIAS, PAINEL } from '../js/tutorial-textos.js';

const raiz = document.getElementById('dash-root'), sb = window.painelSb;
const folha = () => raiz.querySelector('.sheet:not([hidden])');
const parte = () => raiz.querySelector('.tabs [aria-selected="true"]')?.dataset.tab;
const guias = () => PAINEL[folha()?.id || parte()] || [];
const pronto = () => window.dash?.data('corridas').status === 'ok';

let tAviso;
function aviso(msg) {
  const a = document.getElementById('tut-aviso') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tut-aviso' }));
  a.setAttribute('role', 'status'); a.textContent = msg; a.className = 'visivel';
  clearTimeout(tAviso); tAviso = setTimeout(() => { a.className = ''; }, 2600);
}

const tutorial = criaTutorial({ guias: GUIAS, aviso, pagina: () => raiz, caixa: () => folha()?.querySelector('.sheet-box') || null,
  ler: async () => { const { data, error } = await sb.auth.getUser(); if (error) throw error; return data.user?.user_metadata?.tutorial || null; },
  salvar: async (tutorial) => { const { error } = await sb.auth.updateUser({ data: { tutorial } }); if (error) throw error; },
  // No computador a barra das partes fica presa no alto e cobriria o alvo.
  topo: (agora) => { const b = document.getElementById('barra'); return b && getComputedStyle(b).position === 'sticky' && !(agora && b.getBoundingClientRect().top > 10) ? b.offsetHeight + 14 : 0; } });
const confere = () => { if (pronto()) tutorial.confere(guias(), pronto); };

document.getElementById('como-usar').onclick = () => tutorial.rever(guias());
for (const h of raiz.querySelectorAll('.sheet-h')) {
  const b = Object.assign(document.createElement('button'), { type: 'button', className: 'tut-ajuda', textContent: '?' });
  b.setAttribute('aria-label', 'Como preencher'); b.onclick = () => tutorial.rever(guias());
  h.insertBefore(b, h.lastElementChild);
}
// Trocou de parte, abriu uma folha ou foi para o formulário da 99: todos aparecem e somem pelo atributo hidden.
const olheiro = new MutationObserver(confere);
for (const el of raiz.querySelectorAll('.tab, .sheet, #c99-form')) olheiro.observe(el, { attributes: true, attributeFilter: ['hidden'] });

const { data } = await sb.auth.getSession();
if (data.session) { await tutorial.iniciar(data.session.user); window.dash.onData(confere); }
