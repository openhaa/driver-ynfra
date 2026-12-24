import assert from 'node:assert/strict';
import * as K from '../js/coleta.js';
const card = (type, itens) => ({ type, itens });
const i = (label, formattedValue, items) => ({ label, formattedValue, ...(items ? { items } : {}) });
const f = (x) => ({ uuid: 'aaaaaaaa-1', em: 1797894665, titulo: 'Comfort', total: 'R$ 1,00', type: 'TRIP', status: 'COMPLETED', km: '3.40 km', dur: '8 min 3 segundos', o: 'A', d: 'B', ...x });
// Dinheiro: 13,98 arredonda para 14 e a diferença é gorjeta; promoção fica fora do recebido.
const din = K.linhaUber(f(), { requestedAt: 1797894665, cards: [
  card('TripBreakdownCardV2', [i('Preço', 'R$ 8,39', [i('Base', 'R$ 8,39')]), i('Promoção', 'R$ 0,84'), i('Repasse de ganhos', '-R$ 13,98', [i('Dinheiro recebido', '-R$ 13,98')])]),
  card('TripAllPartiesBreakdownCard', [i('Pagamentos de usuários\n', 'R$ 13,98'), i('Valor pago à Uber', '-R$ 4,75')])] });
assert.deepEqual([din.data, din.inicio, din.duracao_min, din.km, din.tipo, din.pagamento, din.pago_usuario, din.tarifa, din.taxa_app, din.promocao, din.gorjeta, din.recebido],
  ['2026-12-21', '20:11', 8.05, 3.4, 'UberComfort', 'Dinheiro', 14, 8.39, 4.75, 0.84, 0.02, 8.41]);
assert.deepEqual((({ gorjeta, recebido, pago_usuario }) => [gorjeta, recebido, pago_usuario])(K.recebeu(din, 20)), [6.02, 14.41, 20]);
assert.deepEqual((({ gorjeta, recebido, pagamento }) => [gorjeta, recebido, pagamento])(K.recebeu(din, 13.98, 'Pix')), [0, 8.39, 'Pix']);
assert.equal(K.recebeu(din, 10).gorjeta, 0);
// Prioridade, pedágio reembolsado e espera, cada um no seu campo.
const pri = K.linhaUber(f({ titulo: 'Prioridade' }), { requestedAt: 1797885958, cards: [card('TripBreakdownCardV2', [i('Preço', 'R$ 9,46', [i('Base', 'R$ 6,13'), i('UberX Prioridade', 'R$ 3,22'), i('Tempo de espera no embarque', 'R$ 0,11')]), i('Reembolsos', 'R$ 20,30', [i('Pedágio', 'R$ 20,30')])])] });
assert.deepEqual([pri.tipo, pri.tarifa, pri.prioridade, pri.espera, pri.pedagio, pri.recebido, pri.pagamento], ['UberX Prioridade', 6.13, 3.22, 0.11, 20.3, 9.46, 'Direto']);
assert.equal(K.brl('R$ 1.234,56'), 1234.56);
assert.equal(K.minutosDe('1 h 2 min 30 segundos'), 62.5);
// Missão: QUEST + MISC com o mesmo valor é um pagamento só; a não cumprida (R$ 0) fica de fora.
const b = K.linhasBonus([f({ uuid: 'q1', type: 'QUEST', titulo: 'Missão de 12 viagens', total: 'R$ 15,00' }), f({ uuid: 'mmmmmmmm-9', type: 'MISC', titulo: 'x', total: 'R$ 15,00' }), f({ uuid: 'q2', type: 'QUEST', total: 'R$ 0,00' })]);
assert.deepEqual(b.map((x) => [x.id, x.tipo, x.recebido]), [['u_mmmmmmmm', 'Bônus de missão (12 viagens)', 15]]);
assert.deepEqual(K.linhasNovas({ feed: [f()], viagens: { 'aaaaaaaa-1': { requestedAt: 1, cards: [] } } }, ['aaaaaaaa']), []);
assert.deepEqual(K.semanas('2026-12-22', '2026-12-24'), [['2026-12-21', '2026-12-28'], ['2026-12-14', '2026-12-21']]);
assert.deepEqual(K.semanas('2026-12-02', '2026-12-24').map((s) => s[0]), ['2026-12-21', '2026-12-14', '2026-12-07', '2026-11-30']);
assert.equal(K.semanas('2026-01-01', '2026-12-24').length, 5);
// O bloco do site (#ext) só acrescenta o que a coleta do Claude ainda não trouxe.
const { lePainel } = await import('../js/calculo.js');
const bl = (id, ids) => ({ colecao: 'arquivo', id: 'corridas_arquivo#' + id, dados: { rows: ids.map((x) => ({ id: x, de: id })) } });
assert.deepEqual(lePainel([bl('ext', ['a', 'c']), bl('1', ['b']), bl('0', ['a'])]).corridas.map((x) => x.id + x.de), ['a0', 'b1', 'cext']);
console.log('ok coleta no computador');
