import assert from 'node:assert/strict';
import * as M from '../js/manutencao.js';
import { criaPdf, quebra, largura } from '../js/pdf.js';

const v = 'v1', hoje = '2026-12-27';
assert.equal(M.somaMeses('2026-01-31', 1), '2026-02-28'); assert.equal(M.somaMeses('2026-11-13', 6), '2027-05-13'); assert.equal(M.somaMeses('2026-12-31', 2), '2027-02-28');
assert.equal(M.somaDias('2026-12-27', 10), '2027-01-06');

// Ritmo: 90 dias até a última leitura; hoje = última + dias passados.
const base = { abastecimentos: [{ veiculo_id: v, data: '2026-05-15', odometro: 143995 }, { veiculo_id: v, data: '2026-10-01', odometro: 152000 }, { veiculo_id: v, data: '2026-12-20', odometro: 156000 }, { veiculo_id: 'outro', data: '2026-12-26', odometro: 999999 }] };
const r = M.ritmo(M.leituras(v, base), hoje);
assert.equal(r.km, 156000); assert.equal(r.porDia, 50); assert.equal(r.hoje, 156350);
assert.equal(M.ritmo([], hoje).hoje, null);
assert.equal(M.ritmo([{ data: '2026-12-20', km: 100 }], hoje).porDia, null);
// Jornada que começa às 23h de São Paulo fica no dia certo.
assert.equal(M.leituras(v, { jornadas: [{ veiculo_id: v, inicio: '2026-12-21T02:00:00Z', km_inicio: 10 }] })[0].data, '2026-12-20');

// Troca de óleo antiga com km conta; a 2ª parcela, sem km, não é troca nova.
const desp = [{ id: 'a', veiculo_id: v, data: '2026-11-13', tipo: 'Troca de óleo', valor: 240.67, odometro: 154511 }, { id: 'b', veiculo_id: v, data: '2026-12-13', tipo: 'Troca de óleo', valor: 240.67, odometro: null }];
const oleo = { id: 'v1:oleo', veiculo_id: v, k: 'oleo', nome: 'Óleo', km: 5000, meses: 6 };
let [s] = M.plano(v, [oleo], desp, [], [], r, hoje);
assert.equal(s.limKm, 159511); assert.equal(s.limData, '2027-05-13'); assert.equal(s.faltaKm, 3161); assert.equal(s.previsto, '2027-02-28'); assert.equal(s.estado, 'ok');
assert.match(M.textoSituacao(s), /faltam 3\.161 km · limite 13\/05\/2027 · por volta de 28\/02\/2027/);
// Vale o que chegar primeiro.
assert.equal(M.situacao({ ...oleo, meses: 1 }, s.ult, r, hoje).estado, 'vencido');
assert.equal(M.situacao({ ...oleo, km: 2500 }, s.ult, r, hoje).estado, 'proximo');
assert.equal(M.situacao({ ...oleo, km: null, meses: null }, s.ult, r, hoje).estado, 'sem_intervalo');
assert.equal(M.situacao(oleo, null, r, hoje).estado, 'sem_registro');
// Marcar como feito passa a valer; apagar a despesa desfaz sozinho.
const feito = { id: 'c', veiculo_id: v, data: hoje, tipo: 'Manutenção', valor: 100, odometro: 156350 }, sv = [{ id: 'c', itens: ['oleo'] }];
assert.equal(M.plano(v, [oleo], [...desp, feito], sv, [], r, hoje)[0].limKm, 161350);
assert.equal(M.plano(v, [oleo], desp, sv, [], r, hoje)[0].limKm, 159511);
// Data informada no plano vale quando é mais nova que o histórico.
assert.equal(M.ultimaVez({ ...oleo, ult_data: '2026-12-01', ult_km: 155500 }, M.historico(v, desp, [])).km, 155500);
// Parcela paga da oficina não vira serviço novo.
assert.deepEqual(M.historico(v, desp, [], [{ tipo: 'Oficina', despesa_id: 'b' }]).map((h) => h.id), ['a']);

const t = M.textoMecanico('Versa', 156350, [{ ...s, estado: 'proximo' }, { ...s, estado: 'ok', item: { nome: 'Velas' } }]);
assert.match(t, /• Óleo: 159\.511 km ou 13\/05\/2027/); assert.ok(!t.includes('Velas')); assert.equal(M.textoMecanico('Versa', 1, []), null);

assert.deepEqual(M.deFabrica('oleo', true), { km: 5000, meses: 6, origem: 'Livreto Nissan flex 2015, pág. M-8, uso severo' });
assert.equal(M.deFabrica('velas', true).meses, null); assert.equal(M.deFabrica('bateria', true).origem, null);
assert.ok(M.temFabrica('Versa Vermelho') && !M.temFabrica('Onix'));

// Contas
const c = { tipo: 'Seguro', valor: 100, vencimento: '2026-12-31' };
assert.equal(M.situacaoConta(c, hoje).texto, 'Vence em 31/12/2026 (4 dias)'); assert.equal(M.situacaoConta(c, '2027-01-01').estado, 'vencido'); assert.equal(M.situacaoConta({ ...c, pago_em: hoje }, hoje).estado, 'pago');
assert.deepEqual(M.parcelas(c, 3, 'g').map((p) => [p.vencimento, p.parcela]), [['2026-12-31', 1], ['2027-01-31', 2], ['2027-02-28', 3]]);
assert.deepEqual(M.parcelas(c, 3, 'g', 2).map((p) => [p.vencimento, p.parcela]), [['2026-12-31', 2], ['2027-01-31', 3]]);

// Custo: 100 dias de R$ 10/dia de combustível; alimentação fica fora; IPVA informado no painel; parcela só no bolso.
const custos = [{ data: '2026-09-19', tipo: 'Combustível', valor: 500 }, { data: '2026-12-01', tipo: 'Combustível', valor: 500 }, { data: '2026-12-01', tipo: 'Alimentação: Comida', valor: 99 }];
const cAno = M.custoPeriodo('2026-01-01', '2026-12-31', custos, [{ tipo: 'Parcela do carro', valor: 800, vencimento: '2026-12-30' }], { ipva: 3000 }, hoje);
assert.equal(cAno.dias, 100); assert.equal(cAno.uso.gasto, 4000); assert.equal(cAno.uso.total, 4040); assert.equal(cAno.bolso.total, 4840);
const c12 = M.custoPeriodo('2026-12-28', '2027-12-27', custos, [], { ipva: 3000, seguro: 0 }, hoje);
assert.equal(c12.uso.gasto, 0); assert.equal(c12.uso.total, 6650);

// PDF: posições do xref certas, acentos em Windows-1252 e quebra de página.
const pdf = Buffer.from(criaPdf(Array.from({ length: 90 }, (_, i) => ({ t: `Serviço (${i}) óleo`, dir: 'R$ 1,00' })), 'Título')).toString('latin1');
const xr = +pdf.match(/startxref\n(\d+)/)[1]; assert.equal(pdf.slice(xr, xr + 4), 'xref');
[...pdf.slice(xr).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(pdf.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
assert.match(pdf, /Serviço \\\(0\\\) óleo/); assert.match(pdf, /\/Count 2/);
assert.ok(quebra('palavra '.repeat(60), 10, 300).every((l) => largura(l, 10) <= 300));
console.log('manutenção ok');
