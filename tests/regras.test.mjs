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
