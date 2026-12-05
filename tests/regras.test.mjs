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
assert.deepEqual(R.consumos(ab), { c: { km: 400, litros: 40, kml: 10 }, d: { km: 300, litros: 25, kml: 12 } });
assert.equal(R.ultimoOdometro('v', ab, [{ veiculo_id: 'v', odometro: 1750 }]), 1750);
assert.equal(R.somaHora('23:50', 20), '00:10');

const res = R.resumoMes('2026-11', {
  corridas: [{ data: '2026-11-02', valor: 10, gorjeta: 2, km: 5 }, { data: '2026-10-30', valor: 99 }],
  abastecimentos: ab, despesas: [{ data: '2026-11-09', valor: 50 }],
});
assert.deepEqual(res, { corridas: 1, ganhos: 12, km_corridas: 5, combustivel: 0, litros: 95, abastecimentos: 4, despesas: 50 });
console.log('ok regras');
