// Edge Function "ler-foto": lê a foto do hodômetro, da bomba ou da nota fiscal
// e devolve os dados do abastecimento em JSON.
// Segredo necessário (Edge Functions > Secrets): ANTHROPIC_API_KEY.
// SUPABASE_URL e SUPABASE_ANON_KEY já existem em toda Edge Function.
import Anthropic from "npm:@anthropic-ai/sdk";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk/helpers/zod";
import { z } from "npm:zod";
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENS = ["https://driver.ynfra.pro", "http://localhost:8765"];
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

    const { tipo, imagem, media_type } = await req.json();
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
