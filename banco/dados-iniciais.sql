-- Rodar uma vez, depois de schema.sql. Troque o e-mail pelo do usuário criado em Authentication > Users.
insert into membros (email) values ('SEU-EMAIL-AQUI') on conflict do nothing;
insert into veiculos (nome, placa, combustivel_padrao) values ('Versa Vermelho', 'BJL1H96', 'Etanol');
