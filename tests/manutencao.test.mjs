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

// Avisos: uma vez por fase; vencido repete a cada semana.
const pl = [{ ...s, estado: 'proximo', faltaDias: null }], ct = [{ id: 'k', tipo: 'IPVA', valor: 10, vencimento: '2027-01-10' }];
let av = M.avisosDoDia(pl, ct, {}, hoje); assert.equal(av.novos.length, 2);
assert.equal(M.avisosDoDia(pl, ct, av.marcas, '2026-12-28').novos.length, 0);
av = M.avisosDoDia(pl, ct, av.marcas, '2027-01-04'); assert.deepEqual(av.novos.map((n) => n.nome), ['IPVA']);
av = M.avisosDoDia([], ct, av.marcas, '2027-01-11'); assert.match(M.textoAviso(av.novos).corpo, /Venceu em 10\/01\/2027/); assert.equal(M.avisosDoDia([], ct, av.marcas, '2027-01-12').novos.length, 0);
assert.equal(M.avisosDoDia([], ct, av.marcas, '2027-01-18').novos.length, 1);
assert.equal(M.textoAviso([]), null);

// Cifra do push: exemplo da RFC 8291, apêndice A.
const P = await import('../ferramentas/avisos/push.js'), de = (t) => new Uint8Array(Buffer.from(t, 'base64url'));
const asPub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', pb = de(asPub), jwk = { kty: 'EC', crv: 'P-256', x: Buffer.from(pb.slice(1, 33)).toString('base64url'), y: Buffer.from(pb.slice(33)).toString('base64url') };
const ec = { name: 'ECDH', namedCurve: 'P-256' }, par = { publicKey: await crypto.subtle.importKey('jwk', jwk, ec, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, ec, true, ['deriveBits']) };
const cif = await P.cifra('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { par, salt: de('DGv6ra1nlYgDCS1FRnbzlw') });
assert.equal(Buffer.from(cif).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
const ks = await P.novasChaves(), [, tk, k] = (await P.vapid('https://web.push.apple.com/abc', ks)).match(/^vapid t=(.+), k=(.+)$/), [h1, c1, s1] = tk.split('.');
assert.equal(JSON.parse(Buffer.from(c1, 'base64url')).aud, 'https://web.push.apple.com');
assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('raw', de(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), de(s1), Buffer.from(h1 + '.' + c1)));

// A função publicada está em dia com as contas do site, e a leitura da nota usa as mesmas chaves de serviço.
const { readFileSync } = await import('node:fs'), le = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
assert.equal(le('supabase/functions/avisos/index.ts'), (await import('../ferramentas/monta_avisos.mjs')).monta(), 'rode node ferramentas/monta_avisos.mjs');
assert.deepEqual(JSON.parse(le('supabase/functions/ler-foto/index.ts').match(/const SERVICOS = (\[.*?\])/)[1]), M.SERVICOS.map((x) => x.k));
console.log('manutenção ok');
