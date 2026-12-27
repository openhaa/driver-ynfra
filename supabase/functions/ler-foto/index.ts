// Edge Function "ler-foto": lê a foto do hodômetro, da bomba ou da nota fiscal
// e devolve os dados do abastecimento em JSON.
// Com tipo "corrida", lê prints da tela de ganhos (99, Lalamove, iFood...) e devolve a lista de corridas.
// Segredo necessário (Edge Functions > Secrets): ANTHROPIC_API_KEY.
// SUPABASE_URL e SUPABASE_ANON_KEY já existem em toda Edge Function.
import Anthropic from "npm:@anthropic-ai/sdk";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk/helpers/zod";
import { z } from "npm:zod";
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENS = ["https://dryver.ynfra.pro", "https://driver.ynfra.pro", "http://localhost:8765"];
const cors = (origem: string | null) => ({
  "Access-Control-Allow-Origin": origem && ORIGENS.includes(origem) ? origem : ORIGENS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const Leitura = z.object({
  odometro: z.number().nullable().describe("km total do hodômetro (número inteiro, sem o trip)"),
  litros: z.number().nullable(),
  preco_litro: z.number().nullable().describe("R$ por litro"),
  valor: z.number().nullable().describe("valor total pago em R$"),
  combustivel: z.enum(["Gasolina comum", "Gasolina aditivada", "Etanol", "GNV", "Diesel"]).nullable(),
  posto: z.string().nullable().describe("nome fantasia do posto, se aparecer"),
  cnpj: z.string().nullable().describe("CNPJ do posto, só números"),
  data: z.string().nullable().describe("data AAAA-MM-DD"),
  hora: z.string().nullable().describe("hora HH:MM"),
  pagamento: z.enum(["Pix", "Débito", "Crédito", "Dinheiro"]).nullable(),
  observacao: z.string().nullable().describe("algo que a pessoa deve conferir, em uma frase curta"),
});

const Corridas = z.object({
  corridas: z.array(z.object({
    data: z.string().nullable().describe("data AAAA-MM-DD"),
    inicio: z.string().nullable().describe("hora de início/aceite HH:MM"),
    fim: z.string().nullable().describe("hora de fim HH:MM"),
    minutos: z.number().nullable().describe("duração em minutos"),
    km: z.number().nullable().describe("distância percorrida em km"),
    valor: z.number().nullable().describe("quanto o motorista/entregador ganhou em R$ (sem a gorjeta)"),
    gorjeta: z.number().nullable().describe("gorjeta em R$, se aparecer"),
    pago_usuario: z.number().nullable().describe("quanto o passageiro/cliente pagou em R$, se aparecer"),
    categoria: z.string().nullable().describe("categoria do serviço (ex.: Pop, Comfort, Moto, Carro, Entrega)"),
    pagamento: z.string().nullable().describe("forma de pagamento, se aparecer (ex.: Dinheiro, Pix, Cartão, Pelo app)"),
  })),
  observacao: z.string().nullable().describe("algo que a pessoa deve conferir, em uma frase curta"),
});

const TIPOS_COMIDA = ["Refeição", "Lanche", "Salgado", "Doce", "Fruta", "Outro"] as const;
const TIPOS_BEBIDA = ["Água", "Café", "Refrigerante", "Suco", "Energético", "Isotônico", "Chá", "Outro"] as const;
const Alimentacao = z.object({
  estabelecimento: z.string().nullable().describe("nome fantasia do lugar"),
  cnpj: z.string().nullable().describe("CNPJ, só números"),
  data: z.string().nullable().describe("data AAAA-MM-DD"),
  hora: z.string().nullable().describe("hora HH:MM"),
  valor: z.number().nullable().describe("valor total pago em R$"),
  pagamento: z.enum(["Pix", "Débito", "Crédito", "Dinheiro"]).nullable(),
  itens: z.array(z.object({
    descricao: z.string().describe("descrição do item como está na nota"),
    quantidade: z.number().nullable().describe("quantidade como está na nota, na unidade do campo unidade: 2 para 2 UN; 0.206 para 0,206 KG. Gramas viram kg e ml vira L. 1 se a nota não mostrar; null se for por peso ou volume e não der para ler"),
    unidade: z.enum(["un", "kg", "L"]).describe("unidade de venda na nota: kg para item por peso (KG, G), L para item por volume (L, ML), un para os demais (UN, PC, CX...) ou se a nota não mostrar. O tamanho da embalagem na descrição (ex.: REFRI 350ML) não conta: é un"),
    categoria: z.enum(["Comida", "Bebida", "Outro"]).nullable().describe("null se a descrição não deixa claro (ex.: código ou abreviação sem sentido)"),
    tipo: z.string().nullable().describe("Comida: " + TIPOS_COMIDA.join(", ") + ". Bebida: " + TIPOS_BEBIDA.join(", ") + ". null se não der para saber"),
    valor: z.number().nullable().describe("valor total do item em R$ (quantidade × unitário, com desconto)"),
  })),
  observacao: z.string().nullable().describe("algo que a pessoa deve conferir, em uma frase curta"),
});

// As chaves são as de SERVICOS em js/manutencao.js (o teste confere).
const SERVICOS = ["oleo", "filtro_oleo", "filtro_ar", "filtro_cabine", "filtro_combustivel", "velas", "correia", "fluido_freio", "freios", "arrefecimento", "cambio", "rodizio", "pneus", "alinhamento", "suspensao", "bateria"] as const;
const Oficina = z.object({
  oficina: z.string().nullable().describe("nome fantasia da oficina ou loja"),
  data: z.string().nullable().describe("data do serviço AAAA-MM-DD"),
  odometro: z.number().nullable().describe("km do carro, se aparecer na nota ou ordem de serviço"),
  valor: z.number().nullable().describe("valor total em R$, com desconto"),
  servicos: z.array(z.enum(SERVICOS)).describe("serviços feitos ou peças trocadas que se encaixam na lista: freios = pastilhas, discos ou lonas; correia = correias; alinhamento = alinhamento ou balanceamento; suspensao = suspensão ou direção; cambio = óleo do câmbio; arrefecimento = fluido do radiador. Só o que a nota mostra"),
  pecas: z.string().nullable().describe("peças e produtos usados, separados por vírgula, até 200 letras"),
  descricao: z.string().nullable().describe("resumo do serviço em poucas palavras, até 100 letras"),
  garantia_meses: z.number().nullable().describe("garantia em meses, se a nota disser (90 dias = 3)"),
  observacao: z.string().nullable().describe("algo que a pessoa deve conferir, em uma frase curta"),
});

const PEDIDOS: Record<string, string> = {
  hodometro: "Foto do painel do carro. Leia o hodômetro total (km), não o parcial/trip. Os demais campos ficam null.",
  bomba: "Foto do visor da bomba de combustível. Leia litros, preço por litro e valor total (R$). Se houver o tipo de combustível na bomba, informe. Os demais campos ficam null.",
  nota: "Foto do cupom ou nota fiscal (NFC-e) de abastecimento. Leia combustível, litros, preço por litro, valor total, nome do posto, CNPJ, data, hora e forma de pagamento.",
};

const anthropic = new Anthropic(); // lê ANTHROPIC_API_KEY do ambiente

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const resp = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), { status, headers: { ...h, "Content-Type": "application/json" } });
  try {
    // Só membros do site (mesma regra do banco).
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: membro, error: e1 } = await sb.rpc("eh_membro");
    if (e1 || !membro) return resp({ erro: "Usuário sem permissão." }, 403);

    const corpo = await req.json();
    if (corpo.tipo === "corrida") {
      const imgs = Array.isArray(corpo.imagens) ? corpo.imagens : [];
      const total = imgs.reduce((s: number, i: { data?: string }) => s + String(i?.data || "").length, 0);
      if (!imgs.length || imgs.length > 20 || total > 25_000_000) return resp({ erro: "Prints inválidos (no máximo 20 partes)." }, 400);
      const app = String(corpo.app || "app de corridas").slice(0, 30);
      const hoje = /^\d{4}-\d{2}-\d{2}$/.test(corpo.hoje || "") ? corpo.hoje : new Date().toISOString().slice(0, 10);
      const r = await anthropic.messages.parse({
        model: "claude-opus-5-5",
        max_tokens: 8000,
        output_config: { effort: "low", format: zodOutputFormat(Corridas) },
        system: "Você extrai corridas e entregas de prints de apps de motorista/entregador no Brasil (99, Uber, Lalamove, iFood Entregadores). " +
          "Números em formato brasileiro (1.234,56) viram 1234.56. Se um valor não estiver legível, use null em vez de adivinhar.",
        messages: [{
          role: "user",
          content: [
            ...imgs.map((i: { data: string; media_type?: string }) => ({ type: "image" as const, source: { type: "base64" as const, media_type: (i.media_type || "image/jpeg") as "image/jpeg", data: i.data } })),
            { type: "text", text: `Prints do app ${app}, em ordem. Podem ser pedaços da mesma tela rolada ou vários prints seguidos da mesma corrida: ` +
              `partes repetidas NÃO são corridas novas. Liste cada corrida/entrega individual uma única vez. Ignore totais do dia ou da semana, saldos e promoções sem corrida. ` +
              `Hoje é ${hoje}: se o print não mostrar o ano, use o deste ano (ou do ano passado se a data ficaria no futuro); "hoje"/"ontem" contam a partir dessa data.` },
          ],
        }],
      });
      if (r.stop_reason === "refusal" || !r.parsed_output) return resp({ erro: "Não consegui ler os prints. Tente prints mais nítidos." }, 422);
      return resp({ leitura: r.parsed_output });
    }
    if (corpo.tipo === "alimentacao") {
      if (typeof corpo.imagem !== "string" || corpo.imagem.length > 6_000_000) return resp({ erro: "Foto inválida." }, 400);
      const r = await anthropic.messages.parse({
        model: "claude-opus-5-5",
        max_tokens: 4000,
        output_config: { effort: "low", format: zodOutputFormat(Alimentacao) },
        system: "Você lê cupons e notas fiscais (NFC-e) de lanchonetes, restaurantes, padarias e lojas de conveniência no Brasil. " +
          "Números em formato brasileiro (1.234,56) viram 1234.56. Se um valor não estiver legível, use null em vez de adivinhar.",
        messages: [{
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: corpo.media_type || "image/jpeg", data: corpo.imagem } },
            { type: "text", text: "Liste cada item comprado. Pela descrição, diga se é Comida ou Bebida e o tipo. " +
              "Quando a descrição não deixar claro (código, abreviação que não dá para entender), use categoria e tipo null: a pessoa vai responder depois." },
          ],
        }],
      });
      if (r.stop_reason === "refusal" || !r.parsed_output) return resp({ erro: "Não consegui ler a nota. Tente uma foto mais nítida." }, 422);
      return resp({ leitura: r.parsed_output });
    }
    if (corpo.tipo === "oficina") {
      if (typeof corpo.imagem !== "string" || corpo.imagem.length > 6_000_000) return resp({ erro: "Foto inválida." }, 400);
      const r = await anthropic.messages.parse({
        model: "claude-opus-5-5",
        max_tokens: 3000,
        output_config: { effort: "low", format: zodOutputFormat(Oficina) },
        system: "Você lê notas fiscais, recibos e ordens de serviço de oficinas e autopeças no Brasil. " +
          "Números em formato brasileiro (1.234,56) viram 1234.56. Se um valor não estiver legível, use null em vez de adivinhar.",
        messages: [{
          role: "user",
          content: [
            corpo.media_type === "application/pdf"
              ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: corpo.imagem } }
              : { type: "image", source: { type: "base64", media_type: corpo.media_type || "image/jpeg", data: corpo.imagem } },
            { type: "text", text: "Leia os dados deste serviço feito no carro." },
          ],
        }],
      });
      if (r.stop_reason === "refusal" || !r.parsed_output) return resp({ erro: "Não consegui ler a nota. Tente uma foto mais nítida." }, 422);
      return resp({ leitura: r.parsed_output });
    }
    const { tipo, imagem, media_type } = corpo;
    if (!PEDIDOS[tipo] || typeof imagem !== "string" || imagem.length > 6_000_000) return resp({ erro: "Foto inválida." }, 400);

    const r = await anthropic.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(Leitura) },
      system: "Você extrai dados de fotos de abastecimento no Brasil. Números em formato brasileiro (1.234,56) viram 1234.56. Se um valor não estiver legível, use null em vez de adivinhar.",
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: media_type || "image/jpeg", data: imagem } },
          { type: "text", text: PEDIDOS[tipo] },
        ],
      }],
    });
    if (r.stop_reason === "refusal" || !r.parsed_output) return resp({ erro: "Não consegui ler a foto. Tente outra mais nítida." }, 422);
    return resp({ leitura: r.parsed_output });
  } catch (e) {
    console.error(e);
    if (e instanceof Anthropic.AuthenticationError) return resp({ erro: "Chave da Anthropic inválida ou ausente." }, 500);
    if (e instanceof Anthropic.RateLimitError) return resp({ erro: "Muitas leituras seguidas. Tente de novo em instantes." }, 429);
    return resp({ erro: "Falha ao ler a foto." }, 500);
  }
});
