// Olho que esconde os valores em reais, como nos aplicativos de banco. Usado no site e no painel (dryverOlho).
// Só a tela muda: campos de formulário, Tarifômetro, texto para o cliente e PDF continuam com o valor de verdade.
// A escolha fica neste aparelho e vale para as duas páginas.
(function (g) {
  'use strict';
  const CHAVE = 'driver-oculto', PONTOS = 'R$ ••••';
  const le = () => { try { return g.localStorage.getItem(CHAVE) === 'sim'; } catch { return false; } };
  const reais = (v) => (v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  let fechado = false;
  function aplica(sim) {
    const mudou = sim !== fechado;
    fechado = sim;
    g.document?.documentElement.classList.toggle('valores-ocultos', sim);
    if (mudou) g.dispatchEvent?.(new Event('olho'));
  }
  const O = {
    fechado: () => fechado,
    muda(sim = !fechado) { try { g.localStorage.setItem(CHAVE, sim ? 'sim' : 'nao'); } catch { /* aba privada: vale só nesta visita */ } aplica(sim); },
    reais: (v) => (fechado && v != null && isFinite(v) ? PONTOS : reais(v)),
    // Frase pronta que já traz um valor dentro (ex.: resumo da coleta).
    texto: (t) => (fechado ? String(t ?? '').replace(/R\$\s*-?\d[\d.]*(,\d+)?/g, PONTOS) : t),
    rotulo: () => (fechado ? 'Mostrar os valores' : 'Esconder os valores'),
    icone: () => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${fechado
      ? '<path d="M10.7 5.1A10.7 10.7 0 0 1 21.9 11.7a1 1 0 0 1 0 .7 10.7 10.7 0 0 1-1.4 2.5"/><path d="M14.1 14.2a3 3 0 0 1-4.3-4.3"/><path d="M17.5 17.5A10.75 10.75 0 0 1 2.1 12.3a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.4-5.1"/><path d="m2 2 20 20"/>'
      : '<path d="M2.1 12.3a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.8 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.8 0"/><circle cx="12" cy="12" r="3"/>'}</svg>`,
  };
  g.dryverOlho = O;
  aplica(le());
  // Outra aba mudou, ou a página voltou do "voltar" do navegador com a escolha antiga.
  g.addEventListener?.('storage', (e) => { if (e.key === CHAVE) aplica(le()); });
  g.addEventListener?.('pageshow', (e) => { if (e.persisted) aplica(le()); });
})(globalThis);
