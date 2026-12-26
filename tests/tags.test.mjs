import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../js/tags.js';
const T = globalThis.dryverTags;

assert.deepEqual(T.limpa(' IPVA, Imposto ,ipva,  Uso   pessoal,'), ['IPVA', 'Imposto', 'Uso pessoal']);
assert.deepEqual(T.limpa(['oleo'], ['Óleo']), ['Óleo']);
assert.deepEqual(T.limpa(null), []);
assert.equal(T.limpa(Array.from({ length: 15 }, (_, i) => 't' + i)).length, 10);
assert.deepEqual(T.padrao('Troca de óleo'), ['Manutenção', 'Preventiva', 'Óleo']);
assert.deepEqual(T.padrao('IPVA / licenciamento'), ['IPVA', 'Imposto', 'Documentação']);
assert.deepEqual(T.padrao('Multa'), ['Multa']);
assert.deepEqual(T.padrao('Outro'), []);

// Tags automáticas acompanham os dados.
// Madrugada acompanha a hora de início, inclusive quando a hora é corrigida.
assert.deepEqual(T.daCorrida(['Chuva'], { inicio: '05:59' }), ['Chuva', 'Madrugada']);
assert.deepEqual(T.daCorrida(['Chuva', 'Madrugada'], { inicio: '06:00' }), ['Chuva']);
assert.deepEqual(T.daCorrida(undefined), []);
assert.deepEqual(T.daCorrida(['Longa', 'curta'], { km: 3, data: '2026-12-25' }), ['Feriado', 'Curta']);
assert.deepEqual(T.daCorrida([], { km: 20 }), ['Longa']);
assert.deepEqual(T.daCorrida([], { km: 3.1 }), []);
assert.deepEqual(T.daCorrida([], { km: 1, tipo: 'UberX (cancelada)' }), []);
// Móveis de 2024 a 2026: Carnaval, Sexta-feira Santa e Corpus Christi.
for (const d of ['2024-02-13', '2024-03-29', '2024-05-30', '2025-03-04', '2025-04-18', '2025-06-19', '2026-02-16', '2026-02-17', '2026-04-03', '2026-06-04', '2026-07-09', '2026-12-31']) assert.ok(T.ehFeriado(d), d);
for (const d of ['2026-02-18', '2026-04-05', '2026-06-05', '2026-12-26', null]) assert.ok(!T.ehFeriado(d), String(d));
assert.deepEqual(T.daJornada(['Feriado', 'Chuva'], '2026-12-26'), ['Chuva']);
assert.deepEqual(T.comparaJornadas([{ recebido: 60, horas: 2, tags: ['Chuva'] }, { recebido: 40, horas: 2, tags: [] }]), [{ tag: 'Chuva', jornadas: 1, recebido: 60, por_hora: 30, dif_hora: 0.5 }]);
assert.deepEqual(T.contaOrcamentos([{ tags: ['Empresa'], fechou: true }, { tags: ['Empresa'] }, {}]), [{ tag: 'Empresa', total: 2, fechados: 1 }]);

assert.deepEqual(T.daCorrida(Array.from({ length: 10 }, (_, i) => 't' + i), { inicio: '01:00' }).slice(-2), ['t8', 'Madrugada']);
const muitas = Array.from({ length: 12 }, (_, i) => 'x' + i);
assert.ok(T.sugere('corridas', [muitas, ['Madrugada']]).includes('Aeroporto'));
assert.ok(!T.sugere('corridas', [['Madrugada']]).includes('Madrugada'));

const cs = [
  { recebido: 30, duracao_min: 30, km: 10, tags: ['Chuva'] }, { recebido: 20, duracao_min: 60, km: 10, tags: [] },
  { recebido: 40, duracao_min: 60, km: 20 }, { recebido: 50, duracao_min: 0, km: 0, tags: ['Chuva'] },  // bônus: fora
];
assert.deepEqual(T.comparaCorridas(cs), [{ tag: 'Chuva', corridas: 1, recebido: 30, por_hora: 60, por_km: 3, dif_hora: 1, dif_km: 0.5 }]);
assert.equal(T.comparaCorridas([cs[0]])[0].dif_hora, null);
assert.deepEqual(T.somaGastos([{ valor: 10, tags: ['A', 'B'] }, { valor: 5, tags: ['B'] }, { valor: 9 }]),
  [{ tag: 'B', lancamentos: 2, total: 15 }, { tag: 'A', lancamentos: 1, total: 10 }]);

// O SQL preenche as despesas antigas com a mesma lista do site.
const sql = readFileSync(new URL('../banco/011-tags.sql', import.meta.url), 'utf8');
for (const [tipo, l] of Object.entries(T.PADRAO)) assert.ok(sql.includes(`when '${tipo}' then ${l.length ? `array[${l.map((t) => `'${t}'`).join(', ')}]` : "'{}'::text[]"}`), tipo);
console.log('tags ok');
