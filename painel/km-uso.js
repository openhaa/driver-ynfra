// Divide os km do hodômetro em três partes: corridas, deslocamento de trabalho e fora do trabalho.
// Função pura (sem tela nem banco) para poder ser testada: node tests/km-uso.test.mjs
(function (raiz) {
  'use strict';
  const JORNADA_MAX_H = 24; // só acima de um dia inteiro a jornada é tratada como esquecida aberta (André já fez 19 h seguidas)
  const DIA = 864e5;
  const soma = (a, f) => a.reduce((t, x) => t + (+f(x) || 0), 0);
  const maisDias = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DIA).toISOString().slice(0, 10);
  const momento = (d, h) => Date.parse(d + 'T' + (h || '00:00').slice(0, 5) + ':00Z');

  function kmUso({ carro, abastecimentos, jornadas, corridas, manuais, online }) {
    // 1. Leituras do hodômetro: a maior de cada dia, sempre crescente.
    const porDia = new Map();
    const le = (data, km) => { if (data && km > 0) porDia.set(data, Math.max(porDia.get(data) || 0, +km)); };
    (abastecimentos || []).filter((a) => a.veiculo === carro).forEach((a) => le(a.data, a.odometro));
    (manuais || []).filter((c) => c.carro === carro).forEach((c) => { le(c.data, c.km_inicio); le(c.data, c.km_fim); });
    const js = (jornadas || []).filter((j) => j.carro === carro && j.km != null);
    js.forEach((j) => { le(j.data, j.odo_inicio); le(j.fim.slice(0, 10), j.odo_fim); });
    const leituras = [];
    [...porDia].sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([data, km]) => {
      if (!leituras.length || km >= leituras[leituras.length - 1].km) leituras.push({ data, km });
    });
    const vazio = { dias: [], inicio: null, fim: null, razao: null, longas: 0 };
    if (leituras.length < 2) return vazio;
    const inicio = leituras[0].data, fim = leituras[leituras.length - 1].data;

    // 2. Trabalho de cada dia. Com jornada marcada o deslocamento é medido; sem ela é estimado
    //    pela proporção entre tempo buscando e tempo em corrida que a Uber registrou.
    const on = (online || []).filter((r) => r.data >= inicio);
    const emCorrida = soma(on, (r) => r.corrida_h);
    const razao = emCorrida ? soma(on, (r) => r.busca_h) / emCorrida : null;
    const trab = new Map();
    const dia = (d) => { if (!trab.has(d)) trab.set(d, { corrida: 0, medido: 0, estimado: 0 }); return trab.get(d); };
    const boas = js.filter((j) => j.horas <= JORNADA_MAX_H).map((j) => ({
      data: j.data, km: j.km, corridas: 0,
      ini: momento(j.ini.slice(0, 10), j.ini.slice(11)), fim: momento(j.fim.slice(0, 10), j.fim.slice(11)),
    }));
    (corridas || []).filter((r) => r.carro === carro && r.km > 0).forEach((r) => {
      const a = momento(r.data, r.inicio), b = a + (+r.duracao_min || 0) * 6e4;
      const j = r.inicio && boas.find((x) => a <= x.fim && b >= x.ini);
      const d = dia(j ? j.data : r.data);
      d.corrida += r.km;
      if (j) j.corridas += r.km;
      else if (r.app !== 'Particular') d.estimado += r.km * (razao || 0);
    });
    boas.forEach((j) => { dia(j.data).medido += Math.max(0, j.km - j.corridas); });

    // 3. Entre duas leituras, o que não foi trabalho é "fora", dividido por igual entre os dias.
    //    Se faltar km num trecho (corrida do outro lado do abastecimento), o vizinho compensa.
    const trechos = []; let falta = 0;
    for (let i = 1; i < leituras.length; i++) {
      const dias = [];
      for (let d = maisDias(leituras[i - 1].data, 1); d <= leituras[i].data; d = maisDias(d, 1)) dias.push(d);
      const t = soma(dias, (d) => { const x = trab.get(d); return x ? x.corrida + x.medido + x.estimado : 0; });
      const sobra = leituras[i].km - leituras[i - 1].km - t - falta;
      falta = Math.max(0, -sobra);
      trechos.push({ dias, fora: Math.max(0, sobra) });
    }
    for (let i = trechos.length - 1; i >= 0 && falta > 0; i--) {
      const tira = Math.min(falta, trechos[i].fora); trechos[i].fora -= tira; falta -= tira;
    }
    const linhas = trechos.flatMap((t) => t.dias.map((d) => {
      const x = trab.get(d) || { corrida: 0, medido: 0, estimado: 0 };
      return { data: d, corrida: x.corrida, medido: x.medido, estimado: x.estimado, fora: t.fora / t.dias.length };
    }));
    return { dias: linhas, inicio, fim, razao, longas: js.length - boas.length };
  }
  function resume(dias) {
    const corrida = soma(dias, (d) => d.corrida), medido = soma(dias, (d) => d.medido), estimado = soma(dias, (d) => d.estimado), fora = soma(dias, (d) => d.fora);
    const desloc = medido + estimado, total = corrida + desloc + fora, p = (v) => (total ? v / total : null);
    return { total, corrida, desloc, medido, estimado, fora, trabalho: corrida + desloc, pct_corrida: p(corrida), pct_desloc: p(desloc), pct_fora: p(fora), pct_trabalho: p(corrida + desloc) };
  }
  raiz.pmKmUso = { kmUso, resume, JORNADA_MAX_H };
})(typeof window !== 'undefined' ? window : globalThis);
