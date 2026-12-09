-- Hora da despesa (ex.: alimentação, para saber quando voltou da pausa).
-- Sem esta coluna o site continua funcionando: mostra a hora em que a despesa foi lançada.
alter table despesas add column if not exists hora time;
