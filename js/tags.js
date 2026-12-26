// Tags de despesas, corridas e abastecimentos: regras puras e o campo de tags (site e painel).
// Script comum (não módulo), porque o painel precisa dele antes de ler os dados. A primeira tag é a principal.
(function (raiz) {
  'use strict';
  const MAX = 10, LETRAS = 30;
  // O que cada tipo de despesa já traz marcado. banco/011-tags.sql usa a mesma lista (o teste confere).
  const PADRAO = {
    'Troca de óleo': ['Manutenção', 'Preventiva', 'Óleo'],
    'Revisão': ['Manutenção', 'Preventiva', 'Revisão'],
    'Pneus': ['Manutenção', 'Pneus'],
    'Freios': ['Manutenção', 'Freios'],
    'Alinhamento e balanceamento': ['Manutenção', 'Alinhamento'],
    'Peças': ['Manutenção', 'Peças'],
    'IPVA / licenciamento': ['IPVA', 'Imposto', 'Documentação'],
    'IPVA e licenciamento': ['IPVA', 'Imposto', 'Documentação'],
    'Alimentação: Comida': ['Alimentação', 'Comida'],
    'Alimentação: Bebida': ['Alimentação', 'Bebida'],
    'Aluguel ou parcela': ['Parcela'],
    'Outro': [],
    'Outros': [],
  };
  const SUGESTOES = {
    despesas: ['Preventiva', 'Corretiva', 'Imprevisto', 'Parcelado', 'Garantia', 'Trabalho', 'Uso pessoal', 'Dedutível', 'Documentação', 'Imposto', 'Viagem'],
    corridas: ['Aeroporto', 'Chuva', 'Evento', 'Hospital', 'Rodoviária', 'Balada', 'Volta vazia', 'Embarque difícil', 'Cliente fixo'],
    abastecimentos: ['Viagem', 'Uso pessoal'],
    jornadas: ['Chuva', 'Evento', 'Trânsito pesado'],
    postos: ['Preço bom', 'Desconto no app', 'Banheiro', 'Evitar'],
    lugares: ['Ponto bom', 'Embarque difícil', 'Evitar'],
    orcamentos: ['Aeroporto', 'Hospital', 'Empresa', 'Ida e volta', 'Cliente fixo'],
  };
  const chave = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Aceita lista ou texto com vírgulas. Tira repetidas ("oleo" = "Óleo") e usa a escrita que já existe em conhecidas.
  function limpa(v, conhecidas = [], max = MAX) {
    const ja = new Set(), out = [], jeito = new Map(conhecidas.map((c) => [chave(c), c]));
    for (const x of (Array.isArray(v) ? v : [v]).flatMap((t) => String(t ?? '').split(','))) {
      const t = x.replace(/\s+/g, ' ').trim().slice(0, LETRAS).trim(), k = chave(t);
      if (!t || ja.has(k)) continue;
      ja.add(k); out.push(jeito.get(k) || t);
    }
    return out.slice(0, max);
  }
  const padrao = (tipo) => (tipo ? [...(PADRAO[tipo] || [tipo])] : []);
  // Feriados nacionais, 9 de julho (SP), segunda e terça de Carnaval e as vésperas de Natal e Ano-Novo. Municipais não entram.
  const FIXOS = new Set(['01-01', '04-21', '05-01', '07-09', '09-07', '10-12', '11-02', '11-15', '11-20', '12-24', '12-25', '12-31']);
  const pascoas = {};
  function pascoa(ano) {  // Meeus/Butcher
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = b >> 2, e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return Date.UTC(ano, Math.floor(n / 31) - 1, (n % 31) + 1);
  }
  function ehFeriado(data) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(data || '')) return false;
    if (FIXOS.has(data.slice(5, 10))) return true;
    const ano = +data.slice(0, 4), dif = Math.round((Date.parse(data.slice(0, 10)) - (pascoas[ano] ||= pascoa(ano))) / 864e5);
    return [-48, -47, -2, 60].includes(dif);  // Carnaval, Sexta-feira Santa, Corpus Christi
  }
  // Tags que saem dos próprios dados: ninguém marca, e acompanham a correção de hora, data ou km.
  const AUTOMATICAS = { corridas: ['Madrugada', 'Feriado', 'Curta', 'Longa'], jornadas: ['Feriado'] };
  const poeAutomaticas = (tags, tabela, valem) => {
    const auto = new Set(AUTOMATICAS[tabela].map(chave));
    return [...limpa(tags || []).filter((t) => !auto.has(chave(t))).slice(0, MAX - valem.length), ...valem];
  };
  // r: { inicio, data, km, tipo }. Curta: até 3 km. Longa: 20 km ou mais. Madrugada: início das 0h às 5h59.
  function daCorrida(tags, r = {}) {
    const km = /cancelad/i.test(r.tipo || '') ? 0 : +r.km || 0;
    return poeAutomaticas(tags, 'corridas', [/^0[0-5]:/.test(r.inicio || '') && 'Madrugada', ehFeriado(r.data) && 'Feriado', km > 0 && km <= 3 && 'Curta', km >= 20 && 'Longa'].filter(Boolean));
  }
  const daJornada = (tags, data) => poeAutomaticas(tags, 'jornadas', ehFeriado(data) ? ['Feriado'] : []);
  // Tags mais usadas primeiro.
  function usadas(listas) {
    const n = new Map();
    listas.forEach((l) => (l || []).forEach((t) => n.set(t, (n.get(t) || 0) + 1)));
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([t]) => t);
  }
  // Sugestões do campo: as 8 mais usadas, as de fábrica e o resto das usadas. As automáticas não se sugerem.
  function sugere(tabela, listas) {
    const u = usadas(listas).filter((t) => !(AUTOMATICAS[tabela] || []).includes(t));
    return limpa([...u.slice(0, 8), ...SUGESTOES[tabela], ...u.slice(8, 30)], [], 50);
  }
  // R$/h e R$/km das corridas com cada tag, contra as corridas sem ela. Fora da conta: sem km ou sem duração (canceladas, bônus).
  function comparaCorridas(corridas) {
    const rs = corridas.filter((r) => r.km > 0 && r.duracao_min > 0), r2 = (n) => +n.toFixed(2);
    const soma = (l) => l.reduce((t, r) => [t[0] + r.recebido, t[1] + r.duracao_min / 60, t[2] + r.km], [0, 0, 0]);
    const geral = soma(rs);
    return usadas(rs.map((r) => r.tags)).map((tag) => {
      const g = rs.filter((r) => (r.tags || []).includes(tag)), [rec, h, km] = soma(g);
      const sem = geral.map((x, i) => x - [rec, h, km][i]), tem = g.length < rs.length;
      const ph = rec / h, pk = rec / km, sh = tem ? sem[0] / sem[1] : null, sk = tem ? sem[0] / sem[2] : null;
      return { tag, corridas: g.length, recebido: r2(rec), por_hora: r2(ph), por_km: r2(pk), dif_hora: tem ? +(ph / sh - 1).toFixed(4) : null, dif_km: tem ? +(pk / sk - 1).toFixed(4) : null };
    });
  }
  // Mesma conta por hora trabalhada (com a espera), para as jornadas.
  const comparaJornadas = (js) => comparaCorridas(js.map((j) => ({ recebido: j.recebido, duracao_min: j.horas * 60, km: 1, tags: j.tags })))
    .map((x) => ({ tag: x.tag, jornadas: x.corridas, recebido: x.recebido, por_hora: x.por_hora, dif_hora: x.dif_hora }));
  // lista: [{ tags, fechou }] → quantos orçamentos de cada tag viraram corrida.
  const contaOrcamentos = (lista) => usadas(lista.map((o) => o.tags)).map((tag) => {
    const g = lista.filter((o) => (o.tags || []).includes(tag)); return { tag, total: g.length, fechados: g.filter((o) => o.fechou).length };
  });
  function somaGastos(gastos) {
    return usadas(gastos.map((g) => g.tags)).map((tag) => {
      const g = gastos.filter((x) => (x.tags || []).includes(tag));
      return { tag, lancamentos: g.length, total: +g.reduce((t, x) => t + (+x.valor || 0), 0).toFixed(2) };
    }).sort((a, b) => b.total - a.total);
  }

  // ---------- campo de tags ----------
  // op: valores, sugestoes, principal (mostra que a primeira é a principal). Devolve { valores, define }.
  let vez = 0;
  function campo(caixa, op = {}) {
    const id = 'tags-' + ++vez, conhecidas = op.sugestoes || [];
    let l = limpa(op.valores || [], conhecidas);
    caixa.classList.add('campo-tags');
    caixa.innerHTML = `<span class="tg-rot" id="${id}">Tags</span><div class="tg-sel" role="group" aria-labelledby="${id}"></div>
      <div class="tg-nova"><input type="text" maxlength="${LETRAS}" autocomplete="off" enterkeyhint="done" placeholder="nova tag" aria-label="Nova tag"><button type="button">Adicionar</button></div>
      <div class="tg-sug" role="group" aria-label="Sugestões de tags"></div><p class="tg-dica"></p>`;
    const el = (s) => caixa.querySelector(s), inp = el('input');
    const bt = (texto, rotulo, classe, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = texto; b.className = classe; b.setAttribute('aria-label', rotulo); b.onclick = fn; return b; };
    const pinta = () => {
      el('.tg-sel').replaceChildren(...l.map((t, i) => {
        const s = document.createElement('span'); s.className = 'tg' + (op.principal && i === 0 ? ' tg-1' : '');
        if (op.principal && i > 0) s.append(bt(t, `Tornar ${t} a tag principal`, 'tg-nome', () => { l = [t, ...l.filter((x) => x !== t)]; pinta(); }));
        else { const n = document.createElement('span'); n.className = 'tg-nome'; n.textContent = t; s.append(n); }
        s.append(bt('×', `Tirar a tag ${t}`, 'tg-x', () => { l = l.filter((x) => x !== t); pinta(); }));
        return s;
      }));
      const tem = new Set(l.map(chave));
      el('.tg-sug').replaceChildren(...(l.length >= MAX ? [] : conhecidas.filter((t) => !tem.has(chave(t))).slice(0, 16)
        .map((t) => bt('+ ' + t, `Adicionar a tag ${t}`, 'tg-mais', () => { l = limpa([...l, t], conhecidas); pinta(); }))));
      el('.tg-dica').textContent = op.principal && l.length > 1 ? 'A primeira é a principal. Toque no nome de outra para trocar.' : '';
    };
    const poe = () => { if (!inp.value.trim()) return; l = limpa([...l, inp.value], conhecidas); inp.value = ''; pinta(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); poe(); } });
    el('.tg-nova button').onclick = poe;
    pinta();
    return { valores: () => { poe(); return [...l]; }, define: (v) => { l = limpa(v, conhecidas); pinta(); } };
  }
  raiz.dryverTags = { PADRAO, SUGESTOES, limpa, padrao, ehFeriado, daCorrida, daJornada, comparaJornadas, contaOrcamentos, usadas, sugere, comparaCorridas, somaGastos, campo };
})(typeof window !== 'undefined' ? window : globalThis);
