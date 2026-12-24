import assert from 'node:assert/strict';
import * as C from '../js/calculo.js';

const custo = { comb: 0.6, combAgora: 0.7, man: 0.2, ipva: 0.15, seguro: 0, velocidade: 30, porKmPassageiro: 1.48 };
// Corrida rápida com volta vazia: manda o km; o lucro nunca fica abaixo do Excelente.
const a = C.calculaPreco({ km: 40, minutos: 40, kmVolta: 40, minVolta: 40, pedagio: 20, custo });
assert.equal(a.regra, 'km');
assert.equal(a.preco, Math.ceil(80 * 1.05 / 0.29 + 20));
assert.ok(a.margem >= 0.71);
// Trânsito pesado: manda o tempo, e mais trânsito encarece.
const b = C.calculaPreco({ km: 5, minutos: 30, custo }), b2 = C.calculaPreco({ km: 5, minutos: 45, custo });
assert.equal(b.regra, 'tempo'); assert.ok(b2.preco > b.preco);
assert.ok(C.calculaPreco({ km: 5, minutos: 30, espera: 30, custo }).preco > b.preco);
// Sem km vazio: vale o mínimo do semáforo do painel (1 − km × custo com passageiro ÷ recebido).
const c = C.calculaPreco({ km: 40, minutos: 40, custo });
assert.equal(c.regra, 'painel'); assert.ok(1 - 40 * 1.48 / c.liquido >= 0.71);
// Em toda forma de pagamento, o líquido depois da taxa cobre o preço mínimo.
for (const t of [C.TAXAS.debito, C.TAXAS.credito, ...Object.values(C.TAXAS.parcelado)]) {
  const r = C.calculaPreco({ km: 40, minutos: 40, kmVolta: 40, minVolta: 40, pedagio: 20, taxa: t, custo });
  assert.ok(r.margem >= 0.71 - 1e-6 && r.liquido >= r.contas.km + 20 - 0.01, 'taxa ' + t);
}
assert.equal(C.taxaDe('parcelado', 12), 22.59); assert.equal(C.taxaDe('avista'), 0);
console.log('ok preço');

const dia = (h, min) => ({ data: '2026-12-15', hora: h, km: 5, duracao_min: min, app: 'Uber', pago_usuario: 15 });  // terça
const cs = [...Array(30)].flatMap(() => [dia(22, 10), dia(18, 15)]);
const f = C.fatoresTransito(cs);
assert.ok(f['util|18|curta'].f > 1.3 && f['util|18|curta'].f < 1.5); assert.equal(f['util|22|curta'].f, 1);
assert.equal(C.fatorDaHora(f, '2026-12-16', '18:40', 5), f['util|18|curta'].f);
assert.equal(C.fatorDaHora(f, '2026-12-19', '18:40', 5), 1);  // sábado sem dados
assert.equal(C.fatorDaHora(f, '2026-12-16', '18:40', 40), 1);  // corrida longa não usa o trânsito das curtas
assert.deepEqual(C.referenciaApps(cs, 5, '2026-12-21'), { valor: 15, n: 60 });
assert.equal(C.referenciaApps(cs, 50, '2026-12-21'), null);
console.log('ok trânsito e referência');

const painel = C.lePainel([
  { colecao: 'frota/veiculos', id: 'Versa', dados: { nome: 'Versa' } }, { colecao: 'doc', id: 'gastos', dados: { ipva_anual: 365 } },
  { colecao: 'arquivo', id: 'abastecimentos#0', dados: { rows: [{ data: '2026-01-01', veiculo: 'Versa', odometro: 1000, valor: 100, km_desde_anterior: null }, { data: '2026-04-11', veiculo: 'Versa', odometro: 2000, valor: 500, km_desde_anterior: 1000 }] } },
]);
const d = C.juntaDados(painel, { veiculos: [{ id: 'v', nome: 'Versa Vermelho' }, { id: 'n', nome: 'Carro Novo' }],
  abastecimentos: [{ veiculo_id: 'v', data: '2026-04-11', odometro: 2000, valor: 500 }, { veiculo_id: 'v', data: '2026-07-20', odometro: 3000, valor: 700 }] });
assert.equal(d.abastecimentos.length, 3);  // o repetido não entra duas vezes
const cv = C.custoDoCarro(d, 'Versa', '2026-07-20');
assert.equal(cv.comb, 0.6); assert.ok(Math.abs(cv.ipva - 0.1) < 1e-9);
assert.equal(C.custoDoCarro(d, 'Carro Novo', '2026-07-20'), null);
console.log('ok custo do carro');

// adicionais, valor mínimo e extras
const base0 = C.calculaPreco({ km: 40, minutos: 40, kmVolta: 40, minVolta: 40, custo });
const noite = C.calculaPreco({ km: 40, minutos: 40, kmVolta: 40, minVolta: 40, pedagio: 20, adicional: 30, extras: 10, custo });
assert.equal(noite.preco, Math.ceil(base0.contas.km * 1.3 + 10 + 20));  // o adicional não pesa no pedágio nem nos extras
const curta = C.calculaPreco({ km: 1, minutos: 3, precoMinimo: 30, extras: 10, custo });
assert.equal(curta.preco, 40); assert.equal(curta.regra, 'minimo');
for (const [d, n] of [['2026-12-25', 'Natal'], ['2027-03-26', 'Sexta-feira Santa'], ['2027-02-09', 'Carnaval'], ['2027-05-27', 'Corpus Christi'], ['2026-07-09', 'Revolução de 1932'], ['2026-12-22', null]]) assert.equal(C.feriado(d), n, d);
assert.equal(C.motivoAdicional('2026-12-22', '18:00'), null);
assert.match(C.motivoAdicional('2026-12-22', '20:00'), /noite/); assert.match(C.motivoAdicional('2026-12-22', '05:59'), /noite/);
assert.equal(C.motivoAdicional('2026-12-22', '06:00'), null); assert.equal(C.motivoAdicional('2026-12-20', '12:00'), 'domingo');
console.log('ok adicionais');

// lucro escolhido: mesmas faixas do semáforo do painel
assert.deepEqual(C.faixasDeLucro({}), { excelente: 71, bom: 61, medio: 46 });
assert.deepEqual(C.faixasDeLucro({ l_boa: 55 }), { excelente: 71, bom: 55, medio: 46 });
const [px, pb, pm] = [71, 61, 46].map((lucroAlvo) => C.calculaPreco({ km: 40, minutos: 40, lucroAlvo, custo }));
assert.ok(px.preco > pb.preco && pb.preco > pm.preco);
[[px, 71], [pb, 61], [pm, 46]].forEach(([r, n]) => assert.equal(Math.floor(r.margem * 100), n));
console.log('ok faixas de lucro');

// pedágios da rota: só no rumo cobrado, uma vez por praça, perto da linha
const praca = [[-23.05, -47.147, [60], 20.3, 'A', 0], [-23.0501, -47.147, [60], 20.3, 'A', 0], [-23.05, -47.1, [90], 5, 'B', 1]];
const reta = (y, a, b) => [[a, y], [(a + b) / 2, y], [b, y]];
assert.deepEqual(C.pedagiosDaRota(reta(-23.05, -47.2, -47.0), praca).map((x) => x.nome), ['A', 'B']);
assert.deepEqual(C.pedagiosDaRota(reta(-23.05, -47.0, -47.2), praca), []);          // sentido contrário
assert.deepEqual(C.pedagiosDaRota(reta(-23.0505, -47.2, -47.0), praca).length, 0);   // pista paralela, a 50 m
assert.equal(C.pedagiosDaRota(reta(-23.0502, -47.2, -47.0), praca, 25).length, 2);   // folga maior
assert.deepEqual(C.pedagiosDaRota(null, praca), []);
const { PEDAGIOS } = await import('../js/pedagios.js');
assert.ok(PEDAGIOS.length > 350 && PEDAGIOS.every((p) => p[0] < -19 && p[0] > -26 && p[2].length && p[3] > 0 && p[3] < 30 && p[4]));
for (const [km, minutos] of [[40, 40], [40, 120], [5, 8]]) {   // o pedágio aumenta o preço no valor dele, seja qual for a conta que valeu
  const [sem, com] = [0, 20].map((pedagio) => C.calculaPreco({ km, minutos, pedagio, custo }));
  assert.equal(com.preco - sem.preco, 20); assert.equal(com.regra, sem.regra);
}
console.log('ok pedágios');

// Coordenadas coladas do Google Maps e escolha do caminho (corrida de 24/12/2026 em Itu: 29,8 km em 35 min x 14,5 km em 36 min).
const { lePonto, escolheRota, poeNomeAntes } = await import('../js/rota.js');
for (const t of [`23°11'44.8"S 47°21'46.8"W`, '23°11′44,8″S, 47°21′46,8″O', '-23.19578, -47.36300', '-23,19578; -47,36300', 'https://www.google.com/maps/place/X/@-23.1,-47.2,17z/data=!3d-23.19578!4d-47.363']) {
  const p = lePonto(t); assert.ok(p && Math.abs(p.lat + 23.19578) < 1e-4 && Math.abs(p.lng + 47.363) < 1e-4, t);
}
for (const t of ['Rua 23, 1431', '13304-640', 'Rua A, 75, Itu', '']) assert.equal(lePonto(t), null, t);
assert.equal(escolheRota([{ km: 29.8, minutos: 35 }, { km: 14.5, minutos: 36.3 }])[0].km, 14.5);
assert.equal(escolheRota([{ km: 100, minutos: 80 }, { km: 90, minutos: 110 }])[0].km, 100);
assert.equal(escolheRota([{ km: 184.9, minutos: 148 }, { km: 168.8, minutos: 162 }])[0].km, 184.9);
assert.equal(escolheRota([{ km: 10, minutos: 20 }, { km: 10.1, minutos: 20.5 }]).length, 1);
const av = [{ nome: 'Avenida Doutor Otaviano, Itu' }, { nome: 'Pastelaria Rodocenter · Avenida Doutor Otaviano, 500, Itu' }];
assert.equal(poeNomeAntes('Rodocenter, Av. Dr. Otaviano - Liberdade, Itu', av)[0], av[1]);
assert.deepEqual(poeNomeAntes('Avenida Doutor Otaviano, Itu', av), av);
assert.deepEqual(poeNomeAntes('Lugar Desconhecido, Itu', av), av);
console.log('ok coordenadas e caminho');
