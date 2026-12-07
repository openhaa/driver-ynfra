-- Rodar uma vez no SQL Editor do Supabase.
-- Jornada de trabalho: início e fim (com pausas) e km do painel, para medir o tempo e os km reais.
create table if not exists jornadas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid references veiculos(id) on delete set null,
  inicio timestamptz not null,
  fim timestamptz,                       -- vazio enquanto a jornada está aberta
  km_inicio integer,
  km_fim integer,
  pausas jsonb not null default '[]',    -- [{"ini": "...", "fim": "..."}]
  obs text,
  criado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists jornadas_inicio on jornadas (inicio);

alter table jornadas enable row level security;
drop policy if exists membros_tudo on jornadas;
create policy membros_tudo on jornadas for all to authenticated using (eh_membro()) with check (eh_membro());
grant select, insert, update, delete on jornadas to authenticated;
