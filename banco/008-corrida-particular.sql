-- Corrida particular: hodômetro no início e no fim, e pedágio pago por você nessa corrida (gasto).
-- Sem estas colunas o site continua salvando a corrida, mas avisa que esses campos não foram guardados.
alter table corridas add column if not exists km_inicio numeric(9, 1);
alter table corridas add column if not exists km_fim numeric(9, 1);
alter table corridas add column if not exists pedagio numeric(10, 2) not null default 0;
