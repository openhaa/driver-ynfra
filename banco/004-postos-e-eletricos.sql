-- Rodar uma vez no SQL Editor do Supabase (depois dos anteriores).
-- 1) Cadastro de postos: nome que você usa, razão social, CNPJ, endereço e posição no mapa.
create table if not exists postos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,                 -- como aparece nos lançamentos (normalmente o nome fantasia)
  nome_fantasia text,
  razao_social text,
  cnpj text,
  endereco text,
  bandeira text,
  lat numeric(9, 6),
  lng numeric(9, 6),
  obs text,
  criado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists postos_nome on postos (lower(nome));

alter table postos enable row level security;
drop policy if exists membros_tudo on postos;
create policy membros_tudo on postos for all to authenticated using (eh_membro()) with check (eh_membro());
grant select, insert, update, delete on postos to authenticated;

alter table abastecimentos add column if not exists posto_id uuid references postos(id) on delete set null;

-- 2) Carro híbrido / elétrico: tipo de motor do veículo.
--    Recarga é gravada em abastecimentos com combustivel = 'Elétrico' (litros = kWh, preco_litro = R$/kWh).
alter table veiculos add column if not exists motor text default 'Flex';
