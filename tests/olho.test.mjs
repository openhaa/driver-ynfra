import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../js/regras.js';
import '../js/olho.js';
const O = globalThis.dryverOlho, sp = (t) => t.replace(/\s/g, ' ');
assert.equal(sp(O.reais(1234.5)), 'R$ 1.234,50');
assert.equal(O.reais(null), '—');
O.muda(true);
assert.equal(O.reais(1234.5), 'R$ ••••');
assert.equal(O.reais(0), 'R$ ••••');
assert.equal(O.reais(null), '—');
assert.equal(O.texto('Uber: 3 corridas novas, R$ 1.084,20 (26/12 às 23:04)'), 'Uber: 3 corridas novas, R$ •••• (26/12 às 23:04)');
assert.equal(O.texto(`Valor: ${R.reais(240)}, 62 km`), 'Valor: R$ ••••, 62 km');
assert.equal(sp(R.reais(240)), 'R$ 240,00');  // texto ao cliente, PDF e o que é gravado nunca mudam
O.muda();
assert.equal(O.texto('R$ 5,00'), 'R$ 5,00');
// O painel publicado é o conteudo.html montado, e nenhum valor em reais escapa do olho.
const c = readFileSync(new URL('../painel/conteudo.html', import.meta.url), 'utf8');
assert.ok(readFileSync(new URL('../painel/index.html', import.meta.url), 'utf8').includes(c), 'rode ferramentas/monta_painel.py');
assert.equal(c.match(/R\$ (\$\{|'\s*\+)|currency:/), null, 'use brl() para mostrar valores');
console.log('ok olho');
