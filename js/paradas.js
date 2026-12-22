// Lista de destinos de uma corrida, como no app da Uber: adicionar, remover e arrastar para mudar a ordem.
// O último da lista é o destino final; os outros são paradas. Usado no site e no painel.
const MAXIMO = 10;
const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${d}</svg>`;

// aoMudar('texto' | 'pronto' | 'lista', linha): digitando, terminou de digitar, ou mudou a ordem ou a quantidade.
export function criaParadas(caixa, { lista = '', valores = [], tamanho = 120, dica = 'para onde foi', achados = false, aoMudar = () => {} } = {}) {
  caixa.classList.add('paradas');
  caixa.innerHTML = '<div class="paradas-l"></div><button type="button" class="paradas-mais">+ Adicionar parada</button>';
  const corpo = caixa.firstElementChild, mais = caixa.lastElementChild;
  const linhas = () => [...corpo.children];
  const rotulos = () => {
    const ls = linhas(), n = ls.length;
    ls.forEach((l, i) => {
      l.rotulo = n === 1 ? 'Destino' : i === n - 1 ? 'Destino final' : `Parada ${i + 1}`;
      l.querySelector('.parada-r').textContent = l.rotulo;
      l.campo.setAttribute('aria-label', l.rotulo);
      l.querySelector('.parada-x').setAttribute('aria-label', 'Remover ' + l.rotulo.toLowerCase());
      l.querySelector('.parada-m').setAttribute('aria-label', `Mover ${l.rotulo.toLowerCase()}: arraste ou use as setas do teclado`);
    });
    caixa.classList.toggle('varias', n > 1);
    mais.hidden = n >= MAXIMO;
  };
  function poe(texto = '') {
    const l = document.createElement('div'); l.className = 'parada';
    l.innerHTML = `<button type="button" class="parada-m">${svg('<path d="M5 9h14M5 15h14"/>')}</button>
      <div class="parada-c"><span class="parada-r"></span><input type="text" autocomplete="off">${achados ? '<select hidden></select>' : ''}</div>
      <button type="button" class="parada-x">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button>`;
    l.campo = l.querySelector('input'); l.achado = l.querySelector('select'); l.ponto = null;
    l.campo.value = texto; l.campo.maxLength = tamanho; l.campo.placeholder = dica;
    if (lista) l.campo.setAttribute('list', lista);
    l.campo.addEventListener('input', () => aoMudar('texto', l));
    // Espera um instante: sair do campo costuma ser o toque em outro botão, e a tela não pode mexer no meio do toque.
    l.campo.addEventListener('change', () => setTimeout(() => l.isConnected && aoMudar('pronto', l), 300));
    l.querySelector('.parada-x').onclick = () => {
      const tinha = !!l.campo.value.trim(), vizinha = l.nextElementSibling || l.previousElementSibling;
      l.remove(); rotulos(); vizinha?.querySelector('.parada-x').focus({ preventScroll: true });
      if (tinha) aoMudar('lista', null);
    };
    ligaArrasto(l);
    corpo.append(l);
    return l;
  }
  // Quem muda de lugar são as vizinhas: a linha arrastada fica no DOM, senão o iPhone solta o dedo.
  function troca(l, para) {
    const v = para < 0 ? l.previousElementSibling : l.nextElementSibling;
    if (!v) return false;
    if (para < 0) l.after(v); else l.before(v);
    rotulos(); return true;
  }
  function ligaArrasto(l) {
    const m = l.querySelector('.parada-m');
    m.addEventListener('keydown', (e) => {
      const p = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!p) return;
      e.preventDefault(); if (troca(l, p)) aoMudar('lista', l);
    });
    m.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault(); m.setPointerCapture(e.pointerId); l.classList.add('arrastando');
      const alturaDo = (ev) => ev.clientY - caixa.getBoundingClientRect().top;  // vale mesmo se a tela rolar
      let base = alturaDo(e), mudou = false;
      const anda = (ev) => {
        const y = alturaDo(ev); let dy = y - base;
        const sobe = dy < 0;  // só troca no sentido do dedo, para não ficar indo e voltando
        while (dy && sobe === dy < 0) {
          const v = sobe ? l.previousElementSibling : l.nextElementSibling, passo = v ? v.offsetHeight : 0;
          if (!v || Math.abs(dy) < passo / 2) break;
          const antes = l.offsetTop; troca(l, sobe ? -1 : 1); mudou = true;
          const andou = l.offsetTop - antes; if (!andou) break;
          base += andou; dy = y - base;
        }
        l.style.transform = `translateY(${dy}px)`;
      };
      const solta = () => {
        ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => m.removeEventListener(n, i ? solta : anda));
        l.classList.remove('arrastando'); l.style.transform = '';
        if (mudou) aoMudar('lista', l);
      };
      m.addEventListener('pointermove', anda); m.addEventListener('pointerup', solta); m.addEventListener('pointercancel', solta);
    });
  }
  const define = (vs) => { corpo.replaceChildren(); (vs?.length ? vs : ['']).slice(0, MAXIMO).forEach((v) => poe(v || '')); rotulos(); };
  mais.onclick = () => { const l = poe(); rotulos(); l.campo.focus(); aoMudar('lista', l); };
  define(valores);
  return { linhas, define, valores: () => linhas().map((l) => l.campo.value.trim()).filter(Boolean) };
}

// Destinos digitados -> colunas do banco, e o contrário.
export const paraBanco = (destinos) => ({ paradas: destinos.slice(0, -1), destino: destinos.at(-1) || null });
export const destinosDe = (c) => [...(Array.isArray(c?.paradas) ? c.paradas : []), c?.destino].filter(Boolean);
export const trajetoDe = (c) => [c?.origem, ...destinosDe(c)].filter(Boolean).join(' → ');
