-- Desconto no abastecimento (app do posto, cupom, cashback na hora).
-- "valor" continua sendo o que foi pago; "desconto" guarda quanto foi abatido do total da bomba.
-- Sem esta coluna o site continua funcionando: grava só o valor pago.
alter table abastecimentos add column if not exists desconto numeric(10, 2) not null default 0;
