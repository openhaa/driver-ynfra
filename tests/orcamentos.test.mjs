import assert from 'node:assert/strict';
import { textoOrcamento, telefoneBR, linkWhats, compara, resumoReal, pct } from '../js/orcamentos.js';
import { criaRota } from '../js/rota.js';

const o = { cliente: 'Ana', data: '2026-12-24', hora: '08:30', origem: 'Casa', destinos: ['Escola', 'Sítio'], km: 25, minutos: 50, espera: 10, preco: 133, forma: 'avista', pedagio: 0 };
const t = textoOrcamento(o);
assert.match(t, /Casa → Escola → Sítio\n/); assert.match(t, /24 de dezembro às 08:30/); assert.match(t, /133,00 \(pix ou dinheiro\)$/);
assert.match(textoOrcamento({ ...o, forma: 'parcelado', parcelas: 3, pedagio: 8, idavolta: true }), /ida e volta[\s\S]*em 3x\), pedágio incluído$/);

assert.equal(telefoneBR('(11) 90000-0000'), '5511900000000');
assert.equal(telefoneBR('+55 11 90000-0000'), '5511900000000');
assert.equal(telefoneBR('55 90000-0000'), '5555900000000');  // DDD 55
assert.equal(telefoneBR(''), ''); assert.equal(telefoneBR('9000'), null);
assert.equal(linkWhats('', 'a b&c'), 'https://wa.me/?text=a%20b%26c');

// Igual à previsão e sem medir: não entra na conta.
assert.deepEqual(compara(o, { km: 25, minutos: 60 }), { km: null, min: null });
const a = compara(o, { km: 30, minutos: 66 }), b = compara({ ...o, mediu: { min: true } }, { km: 25, km_inicio: 100, km_fim: 125, minutos: 60 });
assert.ok(Math.abs(a.km.dif - 0.2) < 1e-9 && Math.abs(a.min.dif - 0.1) < 1e-9);
assert.equal(b.km.dif, 0); assert.equal(b.min.dif, 0);
const r = resumoReal([a, b]);
assert.equal(r.km.n, 2); assert.ok(Math.abs(r.km.dif - 0.1) < 1e-9);
assert.equal(resumoReal([]).km, null);
assert.equal(pct(0.104), '+10%'); assert.equal(pct(-0.05), '−5%'); assert.equal(pct(0.001), 'igual');

// Lugar salvo: o nome resolve direto para o ponto exato, sem consultar o mapa.
const { buscarLugares } = criaRota(null, () => [{ id: 'x', nome: 'Sítio Santana', endereco: 'Itu, São Paulo', lat: -23.1, lng: -47.3 }]);
assert.deepEqual(await buscarLugares(' sitio santana '), [{ nome: 'Sítio Santana · Itu, São Paulo', lat: -23.1, lng: -47.3, salvo: 'x' }]);
console.log('orçamentos ok');
