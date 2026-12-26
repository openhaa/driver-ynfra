-- Tags também nas jornadas e no cadastro de postos. Rodar uma vez no SQL Editor do Supabase (depois do 011).
-- Mesmo formato: lista de textos, vazia quando não há tags. Nenhum campo atual muda; rodar de novo não faz nada.
alter table public.jornadas add column if not exists tags text[] not null default '{}';
alter table public.postos add column if not exists tags text[] not null default '{}';
notify pgrst, 'reload schema';
