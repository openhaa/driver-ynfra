import assert from 'node:assert/strict';
import '../painel/km-uso.js';
const { kmUso, resume } = globalThis.pmKmUso;
const perto = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m || ''} ${a} != ${b}`);
const ab = (data, odometro, veiculo = 'Versa') => ({ data, odometro, veiculo });
const cor = (data, inicio, km, o = {}) => ({ data, inicio, km, duracao_min: 10, carro: 'Versa', app: 'Uber', ...o });
const jor = (data, ini, fim, a, b, o = {}) => ({ data, ini: `${data} ${ini}`, fim: `${o.dataFim || data} ${fim}`, horas: 3, km: b - a, odo_inicio: a, odo_fim: b, carro: 'Versa', ...o });
const online = [{ data: '2026-06-02', busca_h: 1, corrida_h: 2 }];

// Sem jornada: deslocamento estimado (metade dos km com passageiro) e o resto é fora
let r = kmUso({ carro: 'Versa', abastecimentos: [ab('2026-06-01', 1000), ab('2026-06-05', 1100), ab('2026-06-05', 5, 'Argo')], corridas: [cor('2026-06-02', '08:00', 20), cor('2026-06-02', '09:00', 99, { carro: 'Argo' }), cor('2026-06-01', '09:00', 7)], online });
let s = resume(r.dias);
perto(s.total, 100); perto(s.corrida, 20); perto(s.estimado, 10); perto(s.fora, 70); perto(s.pct_trabalho, 0.3);
assert.equal(r.dias.length, 4);
console.log('ok estimado');

// Com jornada: medido; corrida que começou logo antes do início conta na jornada
r = kmUso({ carro: 'Versa', abastecimentos: [ab('2026-06-01', 1000)], jornadas: [jor('2026-06-02', '08:00', '11:00', 1010, 1050)], corridas: [cor('2026-06-02', '07:55', 10), cor('2026-06-02', '09:00', 15)], online });
s = resume(r.dias);
perto(s.total, 50); perto(s.corrida, 25); perto(s.medido, 15); perto(s.estimado, 0); perto(s.fora, 10);
console.log('ok jornada');

// Jornada esquecida aberta não vira trabalho, mas o hodômetro dela vale; particular não ganha estimativa
r = kmUso({ carro: 'Versa', abastecimentos: [ab('2026-06-01', 1000)], jornadas: [jor('2026-06-02', '15:00', '17:00', 1000, 1200, { horas: 26, dataFim: '2026-06-03' })], corridas: [cor('2026-06-02', '15:15', 65, { app: 'Particular' })], online });
s = resume(r.dias);
assert.equal(r.longas, 1); perto(s.total, 200); perto(s.corrida, 65); perto(s.desloc, 0); perto(s.fora, 135);
console.log('ok jornada esquecida');

// Jornada longa de verdade (19 h, virando a noite) conta inteira como trabalho
r = kmUso({ carro: 'Versa', abastecimentos: [ab('2026-06-01', 1000)], jornadas: [jor('2026-06-02', '15:00', '10:00', 1000, 1200, { horas: 19, dataFim: '2026-06-03' })], corridas: [cor('2026-06-02', '15:15', 65, { app: 'Particular' }), cor('2026-06-03', '08:00', 5)], online });
s = resume(r.dias);
assert.equal(r.longas, 0); perto(s.total, 200); perto(s.corrida, 70); perto(s.medido, 130); perto(s.fora, 0);
console.log('ok jornada longa');

// Trecho em que o trabalho passa do hodômetro: o vizinho compensa e o total continua o do hodômetro
const c3 = [cor('2026-06-02', '08:00', 30, { app: 'Particular' })];
r = kmUso({ carro: 'Versa', abastecimentos: [ab('2026-06-01', 1000), ab('2026-06-02', 1010), ab('2026-06-04', 1100)], corridas: c3, online });
perto(resume(r.dias).total, 100); perto(resume(r.dias).fora, 70);
r = kmUso({ carro: 'Versa', abastecimentos: [ab('2026-05-31', 910), ab('2026-06-01', 1000), ab('2026-06-02', 1010)], corridas: c3, online });
perto(resume(r.dias).total, 100); perto(resume(r.dias).fora, 70);
console.log('ok compensação');

assert.equal(kmUso({ carro: 'Argo', abastecimentos: [], corridas: [] }).dias.length, 0);
console.log('ok sem hodômetro');
