-- Dados do painel (corridas Uber/99, tempo online, diário do carro, cadastros e ajustes).
-- Uma tabela genérica: cada registro pertence a uma "colecao" e guarda seus campos em JSON.
-- Rodar uma vez no SQL Editor.
create table if not exists painel_dados (
  colecao text not null,          -- ex.: corridas, tempo_online, diario_carro, gastos, semaforo, frota_veiculos
  id text not null,
  data date,                      -- para filtrar por período (quando fizer sentido)
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now(),
  primary key (colecao, id)
);
create index if not exists painel_dados_col_data on painel_dados (colecao, data);

alter table painel_dados enable row level security;
drop policy if exists membros_tudo on painel_dados;
create policy membros_tudo on painel_dados for all to authenticated using (eh_membro()) with check (eh_membro());
grant select, insert, update, delete on painel_dados to authenticated;
