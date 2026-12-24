import assert from 'node:assert/strict';
import * as R from '../js/regras.js';

assert.deepEqual(R.completaAbastecimento({ preco_litro: '5,99', litros: '30' }), { preco_litro: 5.99, litros: 30, valor: 179.7 });
assert.deepEqual(R.completaAbastecimento({ preco_litro: '3,98', valor: '100' }), { preco_litro: 3.98, litros: 25.126, valor: 100 });
assert.deepEqual(R.completaAbastecimento({ litros: '25', valor: '100' }), { preco_litro: 4, litros: 25, valor: 100 });
assert.equal(R.num('1.234,56'), 1234.56);
assert.equal(R.num('155748'), 155748);
assert.equal(R.num(''), null);

const ab = [
  { id: 'a', veiculo_id: 'v', data: '2026-11-01', odometro: 1000, litros: 30, tanque_cheio: true },
  { id: 'b', veiculo_id: 'v', data: '2026-11-03', odometro: 1200, litros: 10, tanque_cheio: false },
  { id: 'c', veiculo_id: 'v', data: '2026-11-05', odometro: 1400, litros: 30, tanque_cheio: true },
  { id: 'd', veiculo_id: 'v', data: '2026-11-07', odometro: 1700, litros: 25, tanque_cheio: true },
];
assert.deepEqual(R.consumos(ab), { c: { km: 400, litros: 40, kml: 10, tipo: null }, d: { km: 300, litros: 25, kml: 12, tipo: null } });
assert.equal(R.ultimoOdometro('v', ab, [{ veiculo_id: 'v', odometro: 1750 }]), 1750);
assert.equal(R.somaHora('23:50', 20), '00:10');

const res = R.resumoMes('2026-11', {
  corridas: [{ data: '2026-11-02', valor: 10, gorjeta: 2, km: 5 }, { data: '2026-10-30', valor: 99 }],
  abastecimentos: ab, despesas: [{ data: '2026-11-09', valor: 50 }],
});
assert.deepEqual(res, { corridas: 1, ganhos: 12, km_corridas: 5, combustivel: 0, litros: 95, kwh: 0, abastecimentos: 4, despesas: 50 });
console.log('ok regras');
// localização
assert.equal(R.distanciaM(-23.5, -47.45, -23.5, -47.45), 0);
const dd = R.distanciaM(-23.5, -47.45, -23.501, -47.45); assert.ok(dd > 105 && dd < 117, String(dd));
assert.deepEqual(R.postoConhecido([{ lat: -23.5005, lng: -47.45, posto: 'Posto Puma' }, { lat: -23.6, lng: -47.45, posto: 'Longe' }], -23.5, -47.45), { nome: 'Posto Puma', distancia: 56 });
assert.equal(R.postoConhecido([{ lat: -23.6, lng: -47.45, posto: 'Longe' }], -23.5, -47.45), null);
const osm = { elements: [
  { type: 'node', lat: -23.502, lon: -47.45, tags: { amenity: 'fuel', name: 'Auto Posto Marechal', brand: 'Ipiranga' } },
  { type: 'way', center: { lat: -23.5001, lon: -47.45 }, tags: { amenity: 'fuel', brand: 'Shell' } },
  { type: 'node', lat: -23.5, lon: -47.45, tags: { amenity: 'fuel' } },
] };
assert.deepEqual(R.postosOsm(osm, -23.5, -47.45).map((p) => p.nome), ['Posto sem nome', 'Shell', 'Auto Posto Marechal (Ipiranga)']);
console.log('ok localização');

assert.equal(R.mascaraValor('1'), '0,01');
assert.equal(R.mascaraValor('599'), '5,99');
assert.equal(R.mascaraValor('5,999'), '59,99');
assert.equal(R.mascaraValor('123456'), '1.234,56');
assert.equal(R.mascaraValor('0,00'), '');
assert.equal(R.num(R.mascaraValor('123456')), 1234.56);
console.log('ok máscara');

assert.equal(R.postoParecido('Auto Posto Tigre', ['Posto Ituano', 'Auto Posto Tigre De Itu']), 'Auto Posto Tigre De Itu');
assert.equal(R.postoParecido('Posto Ipiranga', ['Posto Ituano']), null);
assert.deepEqual(R.postosFrequentes([{ posto: 'A', data: '2026-01-01' }, { posto: 'B', data: '2026-02-01' }, { posto: 'B', data: '2026-01-01' }], [{ nome: 'C' }]).map((p) => p.nome), ['B', 'A', 'C']);
console.log('ok postos conhecidos');

// corrida particular: tempo e km
assert.deepEqual(R.completaTempo({ inicio: '14:10', fim: '15:00' }), { inicio: '14:10', fim: '15:00', minutos: 50 });
assert.deepEqual(R.completaTempo({ inicio: '23:50', fim: '00:20' }), { inicio: '23:50', fim: '00:20', minutos: 30 });
assert.deepEqual(R.completaTempo({ inicio: '14:10', minutos: '50' }), { inicio: '14:10', fim: '15:00', minutos: 50 });
assert.deepEqual(R.completaTempo({ fim: '00:10', minutos: 20 }), { inicio: '23:50', fim: '00:10', minutos: 20 });
assert.deepEqual(R.completaTempo({ minutos: 30 }, '15:00'), { inicio: '14:30', fim: '15:00', minutos: 30 });
assert.deepEqual(R.completaTempo({ minutos: 30 }, '00:10'), { inicio: null, fim: null, minutos: 30 });
assert.deepEqual(R.completaTempo({ minutos: 30 }), { inicio: null, fim: null, minutos: 30 });
assert.equal(R.kmRodados('155.748', '155.790,5'), 42.5);
assert.equal(R.kmRodados('155790', '155748'), null);
assert.equal(R.kmRodados('', '155748'), null);
assert.equal(R.resumoMes('2026-12', { corridas: [{ data: '2026-12-21', valor: 80, pedagio: 14.2 }], despesas: [{ data: '2026-12-20', valor: 10 }] }).despesas, 24.2);
console.log('ok corrida particular');

const doces = [{ categoria: 'Comida', tipo: 'Doce', quantidade: 2, unidade: 'un', valor: 10 }, { categoria: 'Comida', tipo: 'Doce', quantidade: 0.206, unidade: 'kg', valor: 12 },
  { categoria: 'Comida', tipo: 'Salgado', quantidade: 2, valor: 8 }, { categoria: 'Bebida', tipo: 'Suco', quantidade: 1, unidade: 'un', valor: 5 }];
assert.deepEqual(R.agrupaAlimentos(doces, 35), { Comida: { valor: 30, tipos: ['2× Doce', '0,206 kg Doce', '2× Salgado'], qtd: R.agrupaAlimentos(doces, 35).Comida.qtd }, Bebida: { valor: 5, tipos: ['Suco'], qtd: R.agrupaAlimentos(doces, 35).Bebida.qtd } });
assert.equal(R.qtdItem('0.206', 'kg'), 0.206);
assert.equal(R.qtdItem('0,206', 'kg'), 0.206);
assert.equal(R.qtdItem('', 'kg'), null);
assert.equal(R.qtdItem('', 'un'), 1);
assert.deepEqual(R.leItens('2× Doce, 0,206 kg Doce (Carolina), Suco, 0,5 L Suco').map(({ q, un, tipo }) => [q, un, tipo]),
  [[2, 'un', 'Doce'], [0.206, 'kg', 'Doce (Carolina)'], [1, 'un', 'Suco'], [0.5, 'L', 'Suco']]);
assert.equal(R.leItens('2× Doce, 0,206 kg Doce (Carolina)').map((i) => R.textoItem(i.q, i.un, i.tipo)).join(', '), '2× Doce, 0,206 kg Doce (Carolina)');
console.log('ok unidade da alimentação');

// A versão da página e a do sw.js sobem juntas; todo arquivo do site está na lista.
{
  const { readFileSync, readdirSync } = await import('node:fs');
  const { VERSAO } = await import('../js/versao.js');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.equal(sw.match(/VERSAO = '([^']+)'/)[1], VERSAO);
  for (const a of readdirSync(new URL('../js/', import.meta.url))) assert.ok(sw.includes(`'js/${a}'`), 'falta no sw.js: ' + a);
  console.log('ok versão');
}

{
  const t0 = Date.parse('2026-12-24T22:00:00Z'), em = '2026-12-24T22:00:00Z', min = 60000;
  assert.equal(R.coletaAtiva(null), false);
  assert.equal(R.coletaAtiva({ status: 'pedida', pedido_em: em }, t0 + 5 * min), true);
  assert.equal(R.coletaAtiva({ status: 'coletando', pedido_em: em }, t0 + 16 * min), false);
  assert.equal(R.coletaAtiva({ status: 'pedida', pedido_em: em }, t0 + min, true), false);
  assert.equal(R.coletaAtiva({ status: 'coletando', pedido_em: em }, t0 + min, true), true);
  assert.equal(R.coletaAtiva({ status: 'pronta', pedido_em: em }, t0 + min), false);
  assert.equal(R.pedidoAberto({ status: 'pedida', pedido_em: em }, t0 + min), true);
  assert.equal(R.pedidoAberto({ status: 'pedida', pedido_em: em }, t0 + 16 * min), false);
  assert.equal(R.pedidoAberto({ status: 'coletando', pedido_em: em }, t0 + min), false);
  assert.match(R.textoColeta({ status: 'pedida', pedido_em: em }, t0 + 16 * min), /Sem resposta/);
  assert.equal(R.textoColeta({ status: 'pronta', pedido_em: em, terminado_em: '2026-12-24T22:04:00Z', resumo: '3 corridas novas' }, t0 + 5 * min), '3 corridas novas (24/12 às 19:04)');
  console.log('ok coleta');
}
