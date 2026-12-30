# dryver (dryver.ynfra.pro)

Site para lançar pelo celular, na hora: abastecimentos, despesas do carro e corridas da 99 e particulares.
Mesmo modelo do site de horas: arquivos estáticos no GitHub Pages, dados no Supabase, instalável no iPhone.

## Colocar no ar
1. **Supabase**: criar um projeto novo. Em *SQL Editor*, rodar `banco/schema.sql`.
2. Em *Authentication > Users*, criar o usuário (e-mail e senha). Trocar o e-mail em `banco/dados-iniciais.sql` e rodar.
3. Rodar `banco/historico-drivvo.sql` uma vez (traz os 55 abastecimentos e 6 despesas do Drivvo).
4. Em *Project Settings > API Keys*, copiar a URL e a *Publishable key* para `config.js`. Nunca a *secret key*.
5. **GitHub**: subir estes arquivos no repositório e ligar *Settings > Pages* (branch `main`, pasta raiz). O arquivo `CNAME` já diz `dryver.ynfra.pro`.
6. **DNS** do ynfra.pro: registro CNAME `dryver` → `openhaa.github.io`. Depois marcar *Enforce HTTPS* no Pages.
7. No iPhone: abrir dryver.ynfra.pro no Safari > Compartilhar > **Adicionar à Tela de Início**.

Sem chaves em `config.js`, o site funciona em "modo local" (dados só no aparelho), útil para testar.

## Testes
`node tests/regras.test.mjs` e `node tests/calculo.test.mjs`

## Tutorial guiado
Na primeira vez em cada tela ou formulário, um balão explica cada parte. Motor em `js/tutorial.js`, textos em `js/tutorial-textos.js`, estilo em `tutorial.css`; o painel usa os mesmos (`painel/tutorial.js`).
O que já foi visto fica na conta da pessoa (`user_metadata.tutorial`, no Supabase Auth) e vale no celular e no computador; não precisa de SQL.
Tela ou função nova: escreva os passos em `js/tutorial-textos.js` na mesma entrega. Janela nova leva `data-guia="nome"`. Mudou o nome de um botão? Confira os textos que o citam. Teste: `node tests/tutorial.test.mjs`.

## Leitura por foto (hodômetro, bomba, nota fiscal)
O site manda a foto (reduzida) para a função `ler-foto` do Supabase, que pede ao Claude para ler os números.
Ativar uma vez:
1. Criar uma chave em https://platform.claude.com (Settings > API Keys). Custa centavos por foto.
2. Supabase > **Edge Functions > Secrets**: adicionar `ANTHROPIC_API_KEY` com a chave.
3. Supabase > **Edge Functions > Deploy a new function > Via Editor**: nome `ler-foto`, colar o conteúdo de
   `supabase/functions/ler-foto/index.ts` e clicar em **Deploy**. Deixar "Verify JWT" ligado.
A chave fica só no Supabase; nunca vai para o site nem para o GitHub.

## Tags
Coluna `tags` (lista de textos, a primeira é a principal) em `despesas`, `corridas` e `abastecimentos`: `banco/011-tags.sql`.
Corridas coletadas da Uber/99 não têm linha própria: as tags ficam em `painel_dados`, coleção `tags_corrida`, com o id da corrida.
Nenhuma coleta, importação ou limpeza pode apagar essa coleção. Jornadas e postos têm a mesma coluna (`banco/012-tags-jornadas-postos.sql`); lugares e orçamentos guardam `tags` dentro de `dados`.
Automáticas: Madrugada (0h às 5h59), Feriado, Curta (até 3 km) e Longa (20 km ou mais). Regras em `js/tags.js`.

## Cuidado com o carro (aba Carro)
Contas em `js/manutencao.js`, telas em `js/carro.js`. Plano (`manut_item`), serviços feitos (`manut_servico`, id = id da despesa), contas (`conta_carro`),
ficha (`ficha_carro`) e a lista de comprovantes (`comprovante`) ficam em `painel_dados`. Nenhuma coleta, importação ou limpeza pode apagar essas coleções.
O próximo vencimento é sempre calculado do histórico; nada é gravado, então apagar ou corrigir uma despesa corrige o plano.

**Comprovantes e avisos: ativar uma vez**
1. Rodar `banco/013-comprovantes-e-avisos.sql` no SQL Editor.
2. Edge Functions > Deploy a new function > Via Editor: nome `avisos`, colar `supabase/functions/avisos/index.ts`, Deploy, e **desligar "Verify JWT"** nas configurações dela.
   Não precisa de segredos: a função cria as próprias chaves e confere o login e o agendamento.
3. Colar de novo `supabase/functions/ler-foto/index.ts` na função `ler-foto` (leitura da nota da oficina).
4. No iPhone, abrir o dryver pela Tela de Início (iOS 16.4 ou mais novo) > Ajustes > Ligar avisos.
Mexeu em `js/manutencao.js` ou `ferramentas/avisos/`? Rode `node ferramentas/monta_avisos.mjs` e publique a função de novo.

## Tarifômetro (calculadora de corrida particular)
As contas ficam em `js/calculo.js` (custo do carro igual ao do painel, trânsito, taxas de cartão e preço).
A rota funciona sem configurar nada: OpenStreetMap dá km e tempo livre, e o trânsito vem do histórico de corridas por hora.
Pedágio: o site acha sozinho os pedágios da rota mais rápida (estado de São Paulo) e soma no preço. A lista fica em `js/pedagios.js`, gerada por `ferramentas/monta_pedagios.py` com posições do OpenStreetMap (© colaboradores, ODbL) e as tarifas de 2026. No próximo reajuste (Castello e Raposo em março, demais em julho, Dutra em setembro), atualize `TARIFAS` e gere de novo.

Para usar o trânsito previsto de verdade (TomTom, grátis até 2.500 buscas de endereço e 20 mil rotas por mês, sem cartão):
1. Criar a conta em https://developer.tomtom.com e copiar a chave (API key).
2. Supabase > **Edge Functions > Secrets**: adicionar `TOMTOM_API_KEY` com a chave.
3. Publicar a função `rota` (`supabase/functions/rota/index.ts`), com "Verify JWT" ligado.

## Botão "Coletar corridas"
O botão escolhe o caminho sozinho: se a extensão do Chrome responder, a coleta é feita ali mesmo; senão (iPhone), o pedido vai para o Chrome do PC.

**No computador (extensão, pasta `extensao/`)**
1. Copiar a pasta `extensao` para o computador, abrir `chrome://extensions`, ligar "Modo do desenvolvedor", clicar em
   "Carregar sem compactação" e escolher a pasta. Recarregar o dryver.
2. Estar logado em drivers.uber.com no mesmo Chrome. No primeiro toque, escolher a pasta `Dryver\99\prints`.

A extensão só entra em drivers.uber.com e só devolve a lista e os detalhes das corridas; as contas ficam em `js/coleta.js`.
As corridas vão para o bloco `corridas_arquivo#ext` de `painel_dados`. A planilha do Excel só muda na coleta do Claude.

**Prints da 99**
O botão "Prints da 99" abre as fotos (iPhone ou PC), lê com a função `ler-foto` e lança as corridas novas. Não depende do PC.
No Chrome do PC os prints também podem vir da pasta; o Brave bloqueia o acesso a pastas, então lá só vale o botão.

**No iPhone**
O botão grava um pedido no doc `coleta` de `painel_dados`. O dryver aberto no Chrome do PC, com a extensão, olha esse doc
a cada 20 s a 1 min, coleta e grava o andamento. O PC precisa estar ligado, acordado, com uma aba do dryver aberta e logada.
Os prints da 99 só entram se o Chrome já tiver permissão para a pasta. Um pedido sem resposta vence em 15 min.
A função `coletar` do Supabase não é mais usada.
