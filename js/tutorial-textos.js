// Textos do tutorial guiado. Cada guia aparece sozinho no primeiro acesso à parte que ele explica.
//
// Guia: { exige?, passos }. "exige" é o alvo que precisa estar na tela (padrão: o primeiro alvo do guia).
// Passo: { alvo, titulo, texto, digita?, toque?, comum? }
//   alvo    seletor CSS, "campo:nome" (o campo com esse name), "grupo:nome" (as opções com esse name), "secao:texto"
//           (o quadro com esse título) ou "pai:seletor" (o bloco em volta). Uma lista destaca tudo junto.
//   digita  { campo: 'exemplo' }: mostra o exemplo sendo digitado por cima do campo, sem preencher nada.
//   toque   mostra o dedo no alvo, ou no seletor informado.
//   comum   coisa que se repete em várias telas: é explicada uma vez só, na primeira que aparecer.
// Título com até 40 letras e texto com até 150 (o teste confere). Nome de botão: igual ao da tela.

const SALVAR = { alvo: '.acoes', comum: 'salvar', toque: '.acoes .primario', titulo: 'Não esqueça de salvar', texto: 'Só fica guardado depois de tocar em Salvar. Cancelar fecha sem guardar nada.' };
const TAGS = { alvo: '#tags', comum: 'tags', titulo: 'Tags são etiquetas', texto: 'Servem para separar e comparar depois, como Chuva ou Aeroporto. Toque em uma sugestão ou crie a sua. É opcional.' };
const MAIS = { alvo: 'details.mais summary', comum: 'mais', toque: true, titulo: 'Tem mais campos aqui', texto: 'Toque em Mais detalhes para abrir. Nada ali é obrigatório.' };
const COMPROVANTE = { alvo: '#comps', comum: 'comprovante', titulo: 'Guarde a nota', texto: 'Toque em Foto ou PDF para anexar o comprovante. Ele fica guardado junto com o lançamento.' };
const MAPA = { alvo: ['.confere .mapa', '.confere-c'], comum: 'mapa', titulo: 'Confira no mapa', texto: 'A é a saída e B é o destino. Pino no lugar errado? Arraste. Se houver mais de um caminho, escolha o que vai fazer.' };
const TOTAL = (campos, digita) => ({ alvo: campos, digita, titulo: 'Preencha dois, o terceiro sai sozinho', texto: 'Digite só os números, sem vírgula, nos valores em reais: 429 vira 4,29.' });
const VALOR = (alvo, digita) => ({ alvo, digita, comum: 'moeda', titulo: 'Valor sem vírgula', texto: 'Digite só os números. Os dois últimos são os centavos: 4590 vira 45,90.' });
const OLHO = { alvo: '#olho-bt', comum: 'olho', toque: true, titulo: 'Alguém olhando a tela?', texto: 'O olho esconde os valores em reais. Toque de novo para mostrar. Nada é apagado.' };
const AJUDA = { alvo: '#como-usar', comum: 'ajuda', toque: true, titulo: 'Ficou em dúvida?', texto: 'Toque neste ?, em qualquer tela, para ver a explicação dela de novo, quantas vezes quiser.' };

export const GUIAS = {
  // ---------- início ----------
  inicio: { exige: '.atalhos', passos: [
    { alvo: '#j-iniciar', toque: true, titulo: 'Vai começar a trabalhar?', texto: 'Toque em Iniciar. O dryver marca o tempo e os km do seu dia de trabalho.' },
    { alvo: '[data-novo="abast"]', toque: true, titulo: 'Parou para abastecer?', texto: 'Anote aqui na hora. Com o km do painel, o dryver descobre quanto o carro faz por litro.' },
    { alvo: '[data-app="99"]', toque: true, titulo: 'Corrida de aplicativo', texto: 'Para 99, Lalamove e iFood. Dá para escolher o print do app em vez de digitar.' },
    { alvo: '[data-app="Particular"]', toque: true, titulo: 'Corrida combinada com o passageiro', texto: 'Use quando a corrida não veio de um aplicativo. Você anota o horário, os km e o pedágio.' },
    { alvo: '[data-novo="despesa"]', toque: true, titulo: 'Gastou com o carro?', texto: 'Óleo, pneu, lavagem, multa, comida na rua: tudo o que não é combustível entra em Despesa.' },
    { alvo: 'nav.abas', titulo: 'Trocar de tela', texto: 'Histórico guarda tudo o que foi lançado, Carro cuida da manutenção e Painel mostra os resultados.' },
    AJUDA,
  ] },
  'inicio-mais': { exige: '[data-calcular]', passos: [
    { alvo: '[data-calcular]', toque: true, titulo: 'Quanto cobrar?', texto: 'O Tarifômetro calcula o preço da corrida particular, já contando o custo do seu carro.' },
    { alvo: '[data-coletar]', toque: true, titulo: 'Buscar as corridas da Uber', texto: 'Um toque traz as corridas novas. O computador precisa estar ligado, com o dryver aberto no Chrome.' },
    { alvo: '[data-prints]', toque: true, titulo: 'Vários prints da 99 de uma vez', texto: 'Escolha as fotos e o dryver lança as corridas. As que já existem não entram de novo.' },
    { alvo: '.ini-mes', titulo: 'O resumo do mês', texto: 'Quanto saiu em combustível e despesas, quanto entrou nas corridas lançadas e o último consumo do carro.' },
    OLHO,
  ] },
  'inicio-jornada': { exige: '#j-encerrar', passos: [
    { alvo: '#j-pausa', toque: true, titulo: 'Vai parar um pouco?', texto: 'Toque em Pausar. O tempo parado não conta como trabalho. Na volta, toque em Retomar.' },
    { alvo: '#j-encerrar', toque: true, titulo: 'Terminou o dia?', texto: 'Toque em Encerrar e informe o km do painel. O dryver soma o tempo e os km.' },
    { alvo: '#j-ajustar', titulo: 'Marcou errado?', texto: 'Em Ajustar você corrige o início e as pausas. A jornada continua contando.' },
  ] },
  'inicio-dinheiro': { exige: '#faixa-dinheiro', passos: [
    { alvo: '#faixa-dinheiro', toque: '#faixa-dinheiro a', titulo: 'Corrida paga em dinheiro', texto: 'O aplicativo não sabe quanto o passageiro entregou. Toque em Conferir e diga quanto recebeu.' },
  ] },
  'inicio-carro': { exige: 'secao:Cuidar do carro', passos: [
    { alvo: 'secao:Cuidar do carro', titulo: 'O carro está pedindo atenção', texto: 'Aqui aparecem serviços e contas que venceram ou estão perto de vencer. Toque em um para abrir a tela Carro.' },
  ] },
  'inicio-orcamentos': { exige: '#orcamentos', passos: [
    { alvo: '#orcamentos', titulo: 'Preços que você passou', texto: 'Os orçamentos ficam aqui até virarem corrida. Toque em um para enviar ao cliente ou lançar.' },
  ] },

  // ---------- histórico ----------
  historico: { exige: '.filtros', passos: [
    { alvo: '.filtros', titulo: 'Escolha o que quer ver', texto: 'Troque o mês, o tipo de lançamento ou a tag. Tudo o que está abaixo muda junto.' },
    { alvo: '.hist-tot', titulo: 'As somas', texto: 'Quanto deu de combustível, despesas e corridas no que você escolheu acima.' },
    { alvo: '.hist-lista', titulo: 'Tudo o que foi lançado', texto: 'Toque em uma linha para ver, corrigir ou apagar. Antes de apagar, o dryver pergunta se tem certeza.' },
  ] },
  'historico-real': { exige: 'secao:Orçado x real', passos: [
    { alvo: 'secao:Orçado x real', titulo: 'O previsto bateu com o real?', texto: 'Compara os km e o tempo do orçamento com os da corrida feita. Ajuda a acertar o próximo preço.' },
  ] },
  'historico-tags': { exige: '#orc-tags', passos: [
    { alvo: '#orc-tags', titulo: 'Que pedidos viram corrida', texto: 'De cada tag, mostra quantos orçamentos guardados foram fechados.' },
  ] },

  // ---------- carro ----------
  'carro-vazio': { exige: '.vazio', passos: [
    { alvo: 'section.cartao', toque: 'section.cartao a[href="#ajustes"]', titulo: 'Primeiro, o seu carro', texto: 'Toque em Ajustes e cadastre o carro. Depois esta tela mostra a manutenção e as contas dele.' },
  ] },
  carro: { exige: '#c-ficha', passos: [
    { alvo: '#c-carro', titulo: 'Tem mais de um carro?', texto: 'Escolha aqui. Tudo o que aparece abaixo é do carro escolhido.' },
    { alvo: '#c-ficha', toque: true, titulo: 'A ficha do carro', texto: 'Guarde a foto, o ano, a versão e os dados da compra. Preencha quando puder.' },
    { alvo: '#c-criar', toque: true, titulo: 'Nunca mais esquecer o óleo', texto: 'Toque em Montar o plano e escolha os serviços. O dryver avisa quando cada um estiver perto.' },
    { alvo: 'secao:Contas do carro', toque: '#c-conta', titulo: 'IPVA, seguro e parcelas', texto: 'Cadastre as contas com o dia de vencer. Quando pagar, ela vira despesa sozinha.' },
    { alvo: 'secao:Histórico de manutenção', titulo: 'O que já foi feito', texto: 'Cada serviço marcado como feito fica guardado aqui, com data, km, oficina e valor.' },
    { alvo: '#c-custo', toque: true, titulo: 'Quanto o carro custa por ano', texto: 'Toque em Calcular para ver a soma do que gastou e uma estimativa do que ainda vem.' },
  ] },
  'carro-plano': { exige: '#c-feito', passos: [
    { alvo: '[data-item]', titulo: 'Cada serviço e o seu prazo', texto: 'Em dia, Próximo ou Vencido. Toque no serviço para ver ou mudar de quanto em quanto tempo ele é feito.' },
    { alvo: '#c-feito', toque: true, titulo: 'Voltou da oficina?', texto: 'Toque em Marcar como feito. O próximo prazo é calculado de novo e o gasto já fica lançado.' },
    { alvo: '#c-mec', toque: true, titulo: 'Avisar o mecânico', texto: 'Monta uma mensagem com o que está vencido ou perto. Você confere antes de mandar pelo WhatsApp.' },
  ] },
  'carro-pdf': { exige: '#c-pdf', passos: [
    { alvo: '#c-pdf', toque: true, titulo: 'O histórico em PDF', texto: 'Junta todos os serviços em um arquivo. Bom para mostrar na hora de vender o carro.' },
  ] },

  // ---------- ajustes ----------
  ajustes: { exige: '#novo-veiculo', passos: [
    { alvo: 'secao:Veículos', toque: '#novo-veiculo', titulo: 'Seus carros', texto: 'Toque em Adicionar para cadastrar um carro, ou no nome dele para corrigir.' },
    { alvo: 'secao:Postos', titulo: 'Os postos que você usa', texto: 'Com o local salvo, o dryver reconhece o posto sozinho quando você for abastecer lá.' },
    { alvo: 'secao:Lugares salvos', titulo: 'Endereços com nome', texto: 'Guarde o ponto certo de um lugar, como a casa de um cliente, e use só o nome dele depois.' },
    { alvo: '#avisos', titulo: 'Avisos no celular', texto: 'Ligue para receber um aviso quando uma conta ou um serviço do carro estiver perto de vencer.' },
    { alvo: 'secao:Explicações das telas', titulo: 'Estes balões', texto: 'Aqui você desliga as explicações ou pede para ver todas de novo.' },
  ] },

  // ---------- jornada ----------
  'jornada-ini': { passos: [
    { alvo: 'campo:inicio', titulo: 'A hora em que começou', texto: 'Já vem com a hora de agora. Esqueceu de iniciar? Coloque a hora certa.' },
    { alvo: 'campo:km_inicio', digita: { km_inicio: '84500' }, titulo: 'O km do painel do carro', texto: 'Olhe o número no painel e digite aqui. Com ele, o dryver sabe quantos km você rodou no trabalho.' },
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Pronto para rodar', texto: 'Toque em Iniciar. Pode fechar o dryver: o tempo continua contando.' },
  ] },
  'jornada-fim': { passos: [
    { alvo: 'campo:fim', titulo: 'A hora em que parou', texto: 'Já vem com a hora de agora. Se terminou antes, coloque a hora certa.' },
    { alvo: 'campo:km_fim', digita: { km_fim: '84652' }, titulo: 'O km do painel agora', texto: 'Digite o número que está no painel do carro. A conta dos km rodados sai sozinha.' },
    { alvo: 'pai:#j-pausas', titulo: 'Parou e esqueceu de marcar?', texto: 'Toque em + Adicionar pausa e coloque o horário. Esse tempo sai da conta.' },
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Fechar o dia', texto: 'Confira e toque em Encerrar. Depois dá para corrigir pelo Histórico.' },
  ] },
  'jornada-edita': { passos: [
    { alvo: ['campo:inicio', 'campo:km_inicio'], titulo: 'Corrija o começo', texto: 'Mude a hora, o carro ou o km do painel com que você começou.' },
    { alvo: 'pai:#j-pausas', titulo: 'As pausas', texto: 'Deixe Até vazio se ainda está parado. O ✕ tira uma pausa.' },
    TAGS, SALVAR,
  ] },

  // ---------- abastecimento ----------
  abast: { passos: [
    { alvo: '.seg', titulo: 'Combustível ou tomada?', texto: 'Seu carro usa os dois. Escolha antes de preencher o resto.' },
    { alvo: '#indica', titulo: 'Etanol ou gasolina?', texto: 'Digite os dois preços da bomba. O dryver diz qual sai mais barato para o seu carro.' },
    { alvo: '.fotos', titulo: 'Tire foto e não digite', texto: 'Fotografe o painel, a bomba ou a nota. Os números entram sozinhos. Confira antes de salvar.' },
    { alvo: 'campo:odometro', digita: { odometro: '84652' }, titulo: 'O km do painel', texto: 'É o número total de km do carro. Sem ele não dá para saber o consumo.' },
    TOTAL(['campo:preco_litro', 'campo:litros', 'campo:valor'], { preco_litro: '4,29', valor: '150,00' }),
    { alvo: 'campo:tanque_cheio', titulo: 'Encheu o tanque?', texto: 'Deixe marcado só se encheu até o fim. É de um tanque cheio a outro que o consumo é medido.' },
    { alvo: 'pai:#localizar', toque: '#localizar', titulo: 'Em que posto', texto: 'O dryver procura pelo lugar onde você está. Se errar, toque no desenho do mapa ou escreva o nome.' },
    SALVAR,
  ] },
  recarga: { passos: [
    { alvo: '.seg', titulo: 'Combustível ou tomada?', texto: 'Seu carro usa os dois. Escolha antes de preencher o resto.' },
    { alvo: '.fotos', titulo: 'Tire foto e não digite', texto: 'Fotografe o painel ou a nota. Os números entram sozinhos. Confira antes de salvar.' },
    { alvo: 'campo:odometro', digita: { odometro: '84652' }, titulo: 'O km do painel', texto: 'É o número total de km do carro. Sem ele não dá para saber o consumo.' },
    { alvo: ['campo:preco_litro', 'campo:litros', 'campo:valor'], titulo: 'Preencha dois, o terceiro sai sozinho', texto: 'Carregou em casa? Use o preço do kWh que vem na conta de luz.' },
    { alvo: 'campo:tanque_cheio', titulo: 'Carregou até 100%?', texto: 'Deixe marcado só se a carga ficou completa. É assim que o consumo é medido.' },
    SALVAR,
  ] },
  posto: { passos: [
    { alvo: 'campo:nome', digita: { nome: 'Posto da esquina' }, titulo: 'Como você chama o posto', texto: 'É este nome que vai aparecer nos seus abastecimentos.' },
    { alvo: 'pai:[name="cnpj"]', toque: '#buscar-cnpj', titulo: 'Os dados do posto', texto: 'O CNPJ está na nota fiscal. Digite, toque em Buscar e o endereço é preenchido. É opcional.' },
    { alvo: 'pai:#usar-gps', toque: '#usar-gps', titulo: 'Está no posto agora?', texto: 'Toque em Estou no posto. Na próxima vez, o dryver reconhece o lugar sozinho.' },
    TAGS, SALVAR,
  ] },

  // ---------- corrida ----------
  'corrida-app': { exige: '#linha-ganho:not(.so-um)', passos: [
    { alvo: 'grupo:app', titulo: 'De onde veio a corrida', texto: 'Escolha o aplicativo, ou Particular se combinou direto com o passageiro. Os campos mudam conforme a escolha.' },
    { alvo: '#bloco-print', toque: '#bloco-print .btn', titulo: 'Use o print do aplicativo', texto: 'Toque em Escolher prints e pegue a foto da tela de ganhos. Os campos são preenchidos para você conferir.' },
    { alvo: '#linha-ganho', digita: { valor: '18,40', km: '7,2', minutos: '21' }, titulo: 'Preferiu digitar?', texto: 'Ganho é o que ficou para você. Os km e os minutos mostram se a corrida valeu a pena.' },
    VALOR('campo:gorjeta'),
    TAGS, MAIS, SALVAR,
  ] },
  'corrida-part': { exige: '#bloco-traj', passos: [
    { alvo: ['campo:origem', '#paradas'], digita: { origem: 'Rua das Flores, 120' }, titulo: 'De onde e para onde', texto: 'Com os endereços, o dryver estima os km e o tempo. Pode deixar vazio, ou incluir paradas no caminho.' },
    { alvo: ['campo:inicio', 'campo:fim', 'campo:minutos'], titulo: 'O horário', texto: 'Informe o início e o fim, ou o início e os minutos. O que faltar o dryver completa.' },
    { alvo: ['campo:km_inicio', 'campo:km_fim', 'campo:km'], digita: { km_inicio: '84500', km_fim: '84532' }, titulo: 'Os km da corrida', texto: 'Anote o km do painel antes e depois. Se não anotou, digite só os km rodados.' },
    { alvo: '#linha-ganho', digita: { valor: '120,00' }, titulo: 'Quanto você ganhou', texto: 'O valor combinado com o passageiro, sem a gorjeta. Ela tem um campo próprio logo abaixo.' },
    { alvo: '#bloco-part', titulo: 'Pedágio e cliente', texto: 'O pedágio que você pagou entra como gasto. O nome do cliente ajuda a achar a corrida depois.' },
    TAGS, SALVAR,
  ] },
  'corrida-mapa': { exige: '#mapa-rota .confere-c', passos: [MAPA] },
  dinheiro: { passos: [
    { alvo: '.grade-2', toque: 'campo:v0', titulo: 'Quanto entrou de verdade', texto: 'Digite quanto o passageiro entregou. O que passar do valor do aplicativo conta como gorjeta.' },
    { alvo: '.acoes', titulo: 'Não lembra agora?', texto: 'Toque em Depois. O lembrete continua na tela Início até você responder.' },
  ] },

  // ---------- despesa ----------
  despesa: { passos: [
    { alvo: 'grupo:tipo', titulo: 'Que gasto foi?', texto: 'Escolha o tipo. Em Alimentação aparecem mais campos, para dizer o que comeu ou bebeu.' },
    VALOR('campo:valor', { valor: '45,90' }),
    { alvo: 'campo:descricao', digita: { descricao: 'troca de pastilhas' }, titulo: 'O que foi feito', texto: 'Escreva do seu jeito, para reconhecer depois. Pode deixar vazio.' },
    TAGS, COMPROVANTE, MAIS, SALVAR,
  ] },
  'despesa-alim': { exige: '#bloco-alim', passos: [
    { alvo: '#itens-alim', titulo: 'O que você comprou', texto: 'Diga a quantidade e o tipo. + Item acrescenta outra linha. A descrição é escrita sozinha.' },
    { alvo: '#bloco-alim .fotos', toque: '#bloco-alim .fotos .btn', titulo: 'Tem a nota fiscal?', texto: 'Tire uma foto dela. O dryver lê os itens, o valor e a data. Confira antes de salvar.' },
  ] },

  // ---------- Tarifômetro ----------
  tarifa: { passos: [
    { alvo: ['campo:origem', '#calc-paradas'], digita: { origem: 'Rua das Flores, 120' }, titulo: 'Onde busca e onde deixa', texto: 'Escreva os endereços. O desenho do mapa usa o lugar onde você está agora.' },
    { alvo: ['campo:data', 'campo:hora'], titulo: 'Quando vai ser', texto: 'O horário muda o trânsito. Noite, domingo e feriado têm um adicional.' },
    { alvo: '#calc-rota', toque: true, titulo: 'Deixe o dryver medir', texto: 'Toque em Buscar km e tempo. Ele calcula o caminho e soma os pedágios de São Paulo.' },
    { alvo: ['campo:idavolta', 'campo:volta'], titulo: 'E a volta?', texto: 'Marque a primeira se o passageiro volta com você. A segunda cobra a volta sem ninguém no carro.' },
    { alvo: ['campo:busca', 'campo:espera'], titulo: 'Buscar e esperar também custa', texto: 'Informe os km até o passageiro e os minutos que vai ficar parado esperando.' },
    { alvo: 'grupo:nivel', titulo: 'Quanto quer ganhar', texto: 'Excelente cobra mais, Médio cobra menos. O preço muda na hora, então pode experimentar.' },
    { alvo: 'grupo:forma', titulo: 'Como o cliente vai pagar', texto: 'No cartão, a taxa da maquininha já entra no preço. Você não perde essa parte.' },
  ] },
  'tarifa-preco': { exige: '.calc-preco', passos: [
    MAPA,
    { alvo: '.calc-preco', titulo: 'O preço está aqui', texto: 'É quanto cobrar para ter o lucro que você escolheu.' },
    { alvo: '.calc-contas', titulo: 'De onde vem esse preço', texto: 'O que sai em combustível, manutenção e pedágio, e o que sobra para você.' },
    { alvo: '.acoes', toque: '#calc-guardar', titulo: 'E agora?', texto: 'Copiar pega o texto para mandar ao cliente. Guardar deixa o preço salvo. Lançar registra a corrida.' },
  ] },
  guardar: { passos: [
    { alvo: 'campo:cliente', digita: { cliente: 'Maria' }, titulo: 'Para quem é', texto: 'Escreva o nome do cliente. É por ele que você acha o orçamento na tela Início.' },
    { alvo: 'campo:telefone', digita: { telefone: '(11) 90000-0000' }, titulo: 'O WhatsApp dele', texto: 'Com o número, a conversa abre com a mensagem pronta. Pode deixar vazio.' },
    TAGS,
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Deixar salvo', texto: 'Toque em Guardar. Nada é enviado ao cliente ainda.' },
  ] },
  orcamento: { exige: '#o-whats', passos: [
    { alvo: '#o-whats', toque: true, titulo: 'Mandar para o cliente', texto: 'Abre o WhatsApp com a mensagem escrita. Ela só vai quando você tocar em enviar lá.' },
    { alvo: '#o-abre', titulo: 'O cliente mudou algo?', texto: 'Abra no Tarifômetro, ajuste e toque em Guardar de novo.' },
    { alvo: '#o-lanca', toque: true, titulo: 'A corrida aconteceu?', texto: 'Toque em Lançar como corrida. Os dados já vão preenchidos, é só conferir.' },
  ] },
  'orcamento-feito': { exige: '#o-corrida', passos: [
    { alvo: '.calc-contas', titulo: 'O previsto e o real', texto: 'À esquerda, o que o orçamento previa. À direita, o que foi medido na corrida.' },
  ] },
  lugar: { passos: [
    { alvo: 'campo:nome', titulo: 'O nome do lugar', texto: 'É o que você escreve no lugar do endereço ao calcular ou lançar uma corrida.' },
    TAGS, SALVAR,
  ] },
  veiculo: { passos: [
    { alvo: 'campo:nome', digita: { nome: 'Versa Vermelho' }, titulo: 'Um nome para o carro', texto: 'Use um que você reconheça. Ele aparece em todos os lançamentos.' },
    { alvo: 'grupo:motor', titulo: 'Que motor ele tem', texto: 'Isso muda a tela de abastecer. Em carro elétrico, por exemplo, ela pede kWh em vez de litros.' },
    { alvo: 'campo:ativo', titulo: 'Vendeu o carro?', texto: 'Desmarque Em uso. Ele sai das listas, mas o histórico continua guardado.' },
    SALVAR,
  ] },

  // ---------- cuidados com o carro ----------
  plano: { passos: [
    { alvo: '.chips', titulo: 'O que acompanhar', texto: 'Os marcados entram no plano. Toque para marcar ou desmarcar.' },
    { alvo: 'campo:outro', digita: { outro: 'palheta do limpador' }, titulo: 'Falta algum serviço?', texto: 'Escreva aqui. Ele entra no plano junto com os outros.' },
    { alvo: 'campo:uso', titulo: 'De quanto em quanto tempo', texto: 'Quem trabalha com o carro na cidade costuma ficar no uso severo. Depois dá para mudar cada um.' },
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Montar', texto: 'Toque em Adicionar. Você pode tirar ou incluir serviços depois.' },
  ] },
  'item-ver': { passos: [
    { alvo: '.calc-contas', titulo: 'A situação deste serviço', texto: 'Quando foi feito pela última vez e quando precisa ser feito de novo.' },
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Já fez?', texto: 'Toque em Feito para registrar. Editar muda o prazo entre um serviço e outro.' },
  ] },
  item: { passos: [
    { alvo: ['campo:km', 'campo:meses'], digita: { km: '10000', meses: '12' }, titulo: 'De quanto em quanto tempo', texto: 'Está no manual do carro. Vale o que chegar primeiro: os km ou os meses.' },
    { alvo: ['campo:ult_data', 'campo:ult_km'], titulo: 'Quando foi a última vez', texto: 'Preencha só se esse serviço não estiver no histórico. O próximo prazo é contado a partir daí.' },
    SALVAR,
  ] },
  feito: { passos: [
    { alvo: '.fotos', toque: '.fotos .btn', titulo: 'Tem a nota da oficina?', texto: 'Escolha a foto ou o PDF. O dryver preenche os campos e já guarda a nota.' },
    { alvo: '.chips', titulo: 'O que foi feito', texto: 'Marque os serviços. O prazo de cada um recomeça a contar.' },
    { alvo: ['campo:data', 'campo:km'], digita: { km: '84652' }, titulo: 'Quando e com quantos km', texto: 'O km do carro no dia do serviço. É dele que sai a data da próxima troca.' },
    { alvo: ['campo:valor', 'campo:n'], digita: { valor: '320,00' }, titulo: 'Quanto custou', texto: 'Parcelou? Escolha em quantas vezes. As próximas parcelas entram em Contas do carro.' },
    { alvo: 'campo:garantia', titulo: 'Tem garantia?', texto: 'Coloque até quando vale. Ela aparece no histórico para você cobrar se der problema.' },
    COMPROVANTE, SALVAR,
  ] },
  mecanico: { passos: [
    { alvo: '#tx', titulo: 'A mensagem está pronta', texto: 'Mude o que quiser antes de mandar.' },
    { alvo: '#w', toque: true, titulo: 'Escolha para quem', texto: 'Abre o WhatsApp para você escolher o contato. Nada é enviado sozinho.' },
  ] },
  conta: { passos: [
    { alvo: 'grupo:tipo', titulo: 'Que conta é?', texto: 'Escolha o tipo. Se nenhum servir, use Outro e escreva na descrição.' },
    { alvo: ['campo:valor', 'campo:vencimento'], digita: { valor: '320,00' }, titulo: 'Quanto e até quando', texto: 'O valor e o dia de vencer. O dryver avisa quando estiver perto.' },
    { alvo: 'campo:n', digita: { n: '5' }, titulo: 'É parcelada?', texto: 'Diga quantas parcelas são. Cada uma entra no seu mês, com o mesmo valor.' },
    SALVAR,
  ] },
  'conta-ver': { passos: [
    { alvo: ['campo:data', 'campo:valor'], titulo: 'Quando e quanto pagou', texto: 'Já vem com a data de hoje e o valor da conta. Mude se pagou diferente.' },
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Pagou?', texto: 'Toque em Marcar como paga. O gasto entra no Histórico sozinho, não precisa lançar de novo.' },
  ] },
  'conta-paga': { passos: [
    { alvo: '.acoes', toque: '.acoes .primario', titulo: 'Marcou sem querer?', texto: 'Desfazer pagamento volta a conta para a lista do que falta pagar e tira a despesa do Histórico.' },
  ] },
  ficha: { passos: [
    { alvo: '.ficha', toque: '.ficha .btn', titulo: 'Uma foto do carro', texto: 'Toque em Foto para escolher ou tirar uma. É só para enfeitar a tela.' },
    { alvo: ['campo:versao', 'campo:cambio'], digita: { versao: 'SL 1.6' }, titulo: 'Os dados do carro', texto: 'Estão no documento ou no manual. Eles vão no PDF do histórico.' },
    { alvo: ['campo:data_compra', 'campo:km_compra'], titulo: 'Quando você comprou', texto: 'A data e o km do dia da compra. Pode deixar vazio se não lembrar.' },
    SALVAR,
  ] },
  custo: { passos: [
    { alvo: 'grupo:periodo', titulo: 'Este ano ou o próximo', texto: 'Escolha o período. As somas abaixo mudam junto.' },
    { alvo: '#cc .grade-2', titulo: 'Dois jeitos de somar', texto: 'Custo de uso é o que o carro gasta para rodar. Sai do bolso soma também as parcelas.' },
  ] },

  // ---------- painel ----------
  'p-resumo': { exige: '#indicadores', passos: [
    { alvo: '.barra .tabs', titulo: 'As partes do painel', texto: 'Resumo traz o principal. Nas outras partes estão as comparações, o carro, a lista de corridas e os cadastros.' },
    { alvo: ['#ftoggle', '#filtros'], titulo: 'Escolha o período', texto: 'Em Filtros você separa por ano, mês, aplicativo ou carro. Limpar filtros volta a mostrar tudo.' },
    { alvo: '#indicadores', titulo: 'Seus resultados', texto: 'Quanto recebeu e quanto isso dá por hora, por km e por dia, no período escolhido.' },
    { alvo: '#meta', titulo: 'Quanto falta para a meta', texto: 'Mostra se você está no ritmo do mês. O valor da meta é escolhido em Cadastros.' },
    { alvo: '#custo-meta', titulo: 'Quanto custa cada km', texto: 'E quanto você precisa receber por km e por hora para ter o lucro que quer.' },
    { alvo: '#semaforo', titulo: 'As corridas que valeram a pena', texto: 'Cada corrida ganha uma cor conforme o lucro. Aqui você vê quantas foram de cada cor.' },
    OLHO, AJUDA,
  ] },
  'p-analises': { exige: '#tab-analises .subnav', passos: [
    { alvo: '#tab-analises .subnav', titulo: 'Pule para o que interessa', texto: 'Esta parte é comprida. Toque em um destes nomes para ir direto ao assunto.' },
    { alvo: '#tab-analises details.info summary', toque: true, comum: 'p-info', titulo: 'Não entendeu um número?', texto: 'Toque em Como é calculado. Tem uma explicação em quase todos os quadros.' },
    { alvo: '#semana', titulo: 'Os melhores dias', texto: 'Quanto você ganha por hora em cada dia da semana. Troque para Lucro por hora no alto do quadro.' },
    { alvo: '#horario', titulo: 'Os melhores horários', texto: 'O mesmo, pela hora em que a corrida começou. Ajuda a escolher quando sair.' },
    { alvo: '#apps', titulo: 'Qual aplicativo paga melhor', texto: 'Compara Uber, 99, Lalamove e particular pelos mesmos números.' },
  ] },
  'p-carro': { exige: '#cr-saldo', passos: [
    { alvo: '#cr-saldo', titulo: 'O carro está se pagando?', texto: 'Compara o que entrou nas corridas com o que saiu em combustível, manutenção e pedágio.' },
    { alvo: '#cr-km', titulo: 'Km de trabalho e de passeio', texto: 'Separa os km com passageiro dos outros km que o carro rodou.' },
    { alvo: '#cr-abast', titulo: 'Combustível', texto: 'Quanto gastou, quanto o carro faz por litro e como o preço mudou.' },
    { alvo: '#cr-postos', titulo: 'Onde o combustível rende mais', texto: 'Mostra quantos km o carro fez com o combustível de cada posto.' },
  ] },
  'p-lista': { exige: '#lista', passos: [
    { alvo: '#lista .tablewrap', titulo: 'Corrida por corrida', texto: 'As 100 mais recentes do período. A tabela é larga: arraste para o lado para ver o resto.' },
    { alvo: '#lista .tag-bt', toque: true, titulo: 'Colocar uma tag', texto: 'Marque a corrida com uma etiqueta, como Chuva ou Aeroporto, para comparar depois.' },
  ] },
  'p-cadastros': { exige: '#cp-form', passos: [
    { alvo: '#tab-cadastros .subnav', titulo: 'Tudo o que se preenche', texto: 'Aqui ficam os lançamentos, os custos, a meta e os carros. Toque em um nome para ir direto.' },
    { alvo: '#particular', titulo: 'Corrida particular', texto: 'Para corridas fora dos aplicativos. No fim, toque em Salvar corrida.' },
    { alvo: '#cr-lancar', titulo: 'Abastecimento e gastos', texto: 'São dois formulários, cada um com o seu botão de salvar. O que lançar aqui também aparece no Histórico.' },
    { alvo: '#cr-check', titulo: 'Olhou o carro hoje?', texto: 'Marque OK, Atenção ou Problema em cada item. O que não estiver bem vira lembrete.' },
    { alvo: '#cad-gastos', titulo: 'Gastos que se repetem', texto: 'Parcela, seguro, celular. Eles entram na conta do lucro. Mudou algum? Corrija e salve.' },
    { alvo: '#cad-meta', titulo: 'A meta do mês', texto: 'Quanto você quer receber. O Resumo mostra se está no ritmo.' },
    { alvo: '#cr-frota', titulo: 'Carros e motoristas', texto: 'Para corrigir um carro, digite o mesmo nome e salve de novo.' },
  ] },
  'p-lancar': { exige: '#lancar-menu', passos: [
    { alvo: '#lancar-menu', titulo: 'O que quer anotar?', texto: 'Escolha um. Corrida 99 abre aqui mesmo. Os outros levam para o formulário em Cadastros.' },
  ] },
  'p-99': { exige: '#c99-form', passos: [
    { alvo: 'campo:valor', digita: { valor: '18.40' }, titulo: 'Quanto você ganhou', texto: 'O que ficou para você. Digite só os números: 1840 vira 18.40.' },
    { alvo: ['campo:km', 'campo:dur'], digita: { km: '7.2', dur: '21' }, titulo: 'Km e minutos', texto: 'Estão na tela da corrida, no aplicativo da 99.' },
    { alvo: '.sheet-acts', toque: '.sheet-acts [type=submit]', titulo: 'Salvar', texto: 'Toque em Salvar corrida. O formulário continua aberto, para lançar a próxima.' },
  ] },
  'p-tags': { exige: '#tags-campo', passos: [
    { alvo: '#tags-campo', titulo: 'Tags são etiquetas', texto: 'Toque em uma sugestão ou escreva a sua. O × tira uma tag.' },
    { alvo: '.chave-tags', titulo: 'Vale para o dia todo?', texto: 'Marque aqui para colocar a mesma tag nas outras corridas do dia.' },
    { alvo: '.sheet-acts', toque: '.sheet-acts [type=submit]', titulo: 'Guardar', texto: 'Só vale depois de tocar em Salvar tags.' },
  ] },
};

/** Guias de cada tela do site, na ordem em que devem aparecer. O "exige" de cada um decide se ele cabe no momento. */
export const TELAS = {
  inicio: ['inicio', 'inicio-jornada', 'inicio-mais', 'inicio-dinheiro', 'inicio-carro', 'inicio-orcamentos'],
  historico: ['historico', 'historico-real', 'historico-tags'],
  carro: ['carro-vazio', 'carro', 'carro-plano', 'carro-pdf'],
  ajustes: ['ajustes'],
};
/** Janelas do site: o nome é o data-guia do formulário. */
export const JANELAS = {
  'jornada-ini': ['jornada-ini'], 'jornada-fim': ['jornada-fim'], 'jornada-edita': ['jornada-edita'],
  abast: ['abast'], recarga: ['recarga'], posto: ['posto'], corrida: ['corrida-app', 'corrida-part', 'corrida-mapa'], dinheiro: ['dinheiro'],
  despesa: ['despesa', 'despesa-alim'], tarifa: ['tarifa', 'tarifa-preco'], guardar: ['guardar'], orcamento: ['orcamento', 'orcamento-feito'], lugar: ['lugar'], veiculo: ['veiculo'],
  plano: ['plano'], 'item-ver': ['item-ver'], item: ['item'], feito: ['feito'], mecanico: ['mecanico'], conta: ['conta'], 'conta-ver': ['conta-ver'], 'conta-paga': ['conta-paga'], ficha: ['ficha'], custo: ['custo'],
};
/** Guias do painel: partes (data-tab) e folhas abertas por cima. */
export const PAINEL = { resumo: ['p-resumo'], analises: ['p-analises'], carro: ['p-carro'], lista: ['p-lista'], cadastros: ['p-cadastros'], lancar: ['p-lancar', 'p-99'], 'tags-folha': ['p-tags'] };
