import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { juntaEstados, passosNovos } from '../js/tutorial.js';
import { GUIAS, TELAS, JANELAS, PAINEL } from '../js/tutorial-textos.js';
const le = (a) => readFileSync(new URL('../' + a, import.meta.url), 'utf8');

test('junta o que foi visto no celular e no computador', () => {
  const r = juntaEstados({ desde: 0, vistos: ['inicio'] }, { desde: 0, vistos: ['abast', 'inicio'], desligado: true });
  assert.deepEqual(r, { desde: 0, desligado: true, vistos: ['inicio', 'abast'] });
});
test('o recomeço mais novo vale sozinho, dos dois lados', () => {
  const velho = { desde: 1, vistos: ['inicio', 'abast'], desligado: true }, novo = { desde: 2, vistos: ['carro'] };
  for (const r of [juntaEstados(velho, novo), juntaEstados(novo, velho)]) assert.deepEqual(r, { desde: 2, desligado: false, vistos: ['carro'] });
});
test('dados ausentes ou estragados não quebram', () => {
  assert.deepEqual(juntaEstados(null, { vistos: 'x' }), { desde: 0, desligado: false, vistos: [] });
});
test('o que é comum só é explicado uma vez', () => {
  const tem = (vistos) => passosNovos(GUIAS.despesa, vistos).some((p) => p.comum === 'salvar');
  assert.equal(tem([]), true);
  assert.equal(tem(['c:salvar']), false);
});
test('todo guia existe e é usado em alguma tela', () => {
  const usados = [TELAS, JANELAS, PAINEL].flatMap((m) => Object.values(m).flat());
  assert.deepEqual([...new Set(usados)].sort(), Object.keys(GUIAS).sort());
});
test('toda janela com data-guia tem explicação, e vice-versa', () => {
  const nomes = [...(le('js/app.js') + le('js/carro.js')).matchAll(/data-guia="([^"]+)"/g)].flatMap(([, v]) => (v.includes('${') ? [...v.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]) : [v]));
  assert.deepEqual([...new Set(nomes)].filter((n) => n !== 'nome').sort(), Object.keys(JANELAS).sort());
});
test('textos curtos o bastante para o balão', () => {
  for (const [id, g] of Object.entries(GUIAS)) for (const p of g.passos) {
    assert.ok(p.titulo && p.texto && p.alvo, id);
    assert.ok(p.titulo.length <= 40 && p.texto.length <= 150, `${id}: ${p.titulo} (${p.texto.length})`);
  }
});
