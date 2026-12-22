-- Corrida particular com mais de um destino: paradas entre a origem e o destino final, na ordem.
alter table corridas add column if not exists paradas jsonb not null default '[]';
