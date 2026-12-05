-- Rodar uma vez no SQL Editor (depois de schema.sql).
-- 1) Localização do abastecimento, para reconhecer o posto pelo GPS da próxima vez.
alter table abastecimentos add column if not exists lat numeric(9, 6);
alter table abastecimentos add column if not exists lng numeric(9, 6);
alter table abastecimentos add column if not exists precisao integer;

-- 2) Liberar a Lenita: troque pelo e-mail do usuário dela (o mesmo de Authentication > Users).
insert into membros (email) values ('EMAIL-DA-LENITA-AQUI') on conflict do nothing;
