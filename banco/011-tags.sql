-- Tags em despesas, corridas e abastecimentos. Rodar uma vez no SQL Editor do Supabase.
-- Lista de textos na ordem escolhida; a primeira é a principal. Sem tags = lista vazia.
-- Nenhum campo atual muda. As despesas que já existem ganham as tags do tipo delas (mesma lista de js/tags.js).
-- Rodar de novo não faz nada: não repõe tags que você tirou.
-- As tags das corridas da Uber/99 coletadas ficam em painel_dados (colecao 'tags_corrida', id da corrida).
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'despesas' and column_name = 'tags') then
    return;
  end if;
  alter table public.despesas add column tags text[] not null default '{}';
  alter table public.corridas add column if not exists tags text[] not null default '{}';
  alter table public.abastecimentos add column if not exists tags text[] not null default '{}';
  update public.despesas set tags = case tipo
    when 'Troca de óleo' then array['Manutenção', 'Preventiva', 'Óleo']
    when 'Revisão' then array['Manutenção', 'Preventiva', 'Revisão']
    when 'Pneus' then array['Manutenção', 'Pneus']
    when 'Freios' then array['Manutenção', 'Freios']
    when 'Alinhamento e balanceamento' then array['Manutenção', 'Alinhamento']
    when 'Peças' then array['Manutenção', 'Peças']
    when 'IPVA / licenciamento' then array['IPVA', 'Imposto', 'Documentação']
    when 'IPVA e licenciamento' then array['IPVA', 'Imposto', 'Documentação']
    when 'Alimentação: Comida' then array['Alimentação', 'Comida']
    when 'Alimentação: Bebida' then array['Alimentação', 'Bebida']
    when 'Aluguel ou parcela' then array['Parcela']
    when 'Outro' then '{}'::text[]
    when 'Outros' then '{}'::text[]
    else array[tipo]
  end;
  update public.corridas set tags = array['Madrugada'] where inicio < '06:00' and tags = '{}';
end $$;
notify pgrst, 'reload schema';
