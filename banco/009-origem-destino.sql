-- Corrida particular: de onde saiu e para onde foi.
alter table corridas add column if not exists origem text;
alter table corridas add column if not exists destino text;
