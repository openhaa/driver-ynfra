-- Comprovantes (fotos e PDFs das despesas) e avisos no celular. Rodar uma vez no SQL Editor do Supabase.
-- Só cria coisas novas; nenhum dado atual muda. Rodar de novo não faz mal.

-- 1) Comprovantes: pasta privada, até 10 MB por arquivo. Só membros leem e gravam.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists comprovantes_membros on storage.objects;
create policy comprovantes_membros on storage.objects for all to authenticated
  using (bucket_id = 'comprovantes' and public.eh_membro()) with check (bucket_id = 'comprovantes' and public.eh_membro());

-- 2) Aparelhos que aceitaram receber avisos.
create table if not exists public.avisos_aparelhos (
  endpoint text primary key check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  criado_por text default (auth.jwt() ->> 'email'),
  criado_em timestamptz not null default now()
);
alter table public.avisos_aparelhos enable row level security;
drop policy if exists membros_tudo on public.avisos_aparelhos;
create policy membros_tudo on public.avisos_aparelhos for all to authenticated using (public.eh_membro()) with check (public.eh_membro());
grant select, insert, update, delete on public.avisos_aparelhos to authenticated;

-- 3) Chaves e memória da função "avisos". Sem política: o site não lê, só a função.
create table if not exists public.avisos_config (id text primary key, valor jsonb not null);
alter table public.avisos_config enable row level security;
revoke all on public.avisos_config from anon, authenticated;
insert into public.avisos_config (id, valor)
values ('cron', jsonb_build_object('segredo', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))) on conflict (id) do nothing;
grant select, insert, update, delete on public.avisos_config, public.avisos_aparelhos to service_role;
grant select on public.painel_dados, public.veiculos, public.abastecimentos, public.despesas, public.corridas, public.jornadas to service_role;

-- 4) Todo dia às 9h (12h UTC) a função confere o que está perto de vencer.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('dryver-avisos', '0 12 * * *', $$
  select net.http_post(
    url := 'https://kjigtzybkiuretdvjzfr.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', (select valor ->> 'segredo' from public.avisos_config where id = 'cron')),
    body := '{"acao":"diario"}'::jsonb)
$$);
notify pgrst, 'reload schema';
