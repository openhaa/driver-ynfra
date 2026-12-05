-- Banco do controlador driver.ynfra.pro (Supabase / Postgres).
-- Rodar uma vez no SQL Editor do Supabase. Depois rode dados-iniciais.sql.

create extension if not exists pgcrypto;

-- Quem pode usar o site. Sem políticas: ninguém lê esta tabela pela API.
create table if not exists membros (email text primary key);
alter table membros enable row level security;

create or replace function eh_membro() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membros where lower(email) = lower(auth.jwt() ->> 'email'));
$$;

create table if not exists veiculos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,                 -- ex.: Versa Vermelho
  placa text,
  combustivel_padrao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists abastecimentos (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid references veiculos(id) on delete set null,
  data date not null,
  hora time,
  odometro integer,
  combustivel text not null,
  preco_litro numeric(8, 3),
  litros numeric(8, 3),
  valor numeric(10, 2) not null check (valor >= 0),
  tanque_cheio boolean not null default true,
  posto text,
  pagamento text,
  obs text,
  fonte text not null default 'site',   -- site | drivvo
  criado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists abastecimentos_data on abastecimentos (data);

create table if not exists despesas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid references veiculos(id) on delete set null,
  data date not null,
  tipo text not null,
  descricao text,
  valor numeric(10, 2) not null check (valor >= 0),
  odometro integer,
  local text,
  fonte text not null default 'site',
  criado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists despesas_data on despesas (data);

-- Corridas lançadas à mão (99, particular). As da Uber continuam vindo da coleta automática.
create table if not exists corridas (
  id uuid primary key default gen_random_uuid(),
  veiculo_id uuid references veiculos(id) on delete set null,
  app text not null default '99',
  tipo text,
  data date not null,
  inicio time not null,
  fim time,
  minutos integer,
  km numeric(8, 2),
  valor numeric(10, 2) not null,        -- o que o motorista ganhou
  pago_usuario numeric(10, 2),          -- o que o passageiro pagou (taxa do app = diferença)
  gorjeta numeric(10, 2) not null default 0,
  pagamento text,
  cliente text,
  motorista text,
  obs text,
  criado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists corridas_data on corridas (data);

do $$
declare t text;
begin
  foreach t in array array['veiculos', 'abastecimentos', 'despesas', 'corridas'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists membros_tudo on %I', t);
    execute format('create policy membros_tudo on %I for all to authenticated using (eh_membro()) with check (eh_membro())', t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on veiculos, abastecimentos, despesas, corridas to authenticated;
grant execute on function eh_membro() to authenticated;
