// Edge Function "coletar": o botão "Coletar corridas" do site chama esta função, que acorda o Claude.
// O Claude abre a Uber no PC do André (já logado), lê os prints da 99 da pasta e grava no painel.
// Segredo necessário (Edge Functions > Secrets): COLETA_TOKEN (gerado na tarefa "Coleta diária de corridas Uber"
// em claude.ai/code/routines > Edit > Trigger > API > Generate token). Ele só serve para iniciar essa tarefa.
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENS = ["https://dryver.ynfra.pro", "http://localhost:8765"];
const TAREFA = Deno.env.get("COLETA_TAREFA") || "trig_01VTXLGHdjVUvseoxBt8hHmk";
const ESPERA_MIN = 15;  // um pedido sem resposta só libera outro depois disto (mesmo valor de regras.js)
const cors = (origem: string | null) => ({
  "Access-Control-Allow-Origin": origem && ORIGENS.includes(origem) ? origem : ORIGENS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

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
    const { data: membro, error } = await sb.rpc("eh_membro");
    if (error || !membro) return resp({ erro: "Usuário sem permissão." }, 403);

    const token = Deno.env.get("COLETA_TOKEN");
    if (!token) return resp({ erro: "Falta o segredo COLETA_TOKEN no Supabase." }, 503);

    const { data: atual, error: eLer } = await sb.from("painel_dados").select("dados").eq("colecao", "doc").eq("id", "coleta").maybeSingle();
    if (eLer) throw eLer;
    const c = atual?.dados;
    if (c && ["pedida", "coletando"].includes(c.status) && Date.now() - Date.parse(c.pedido_em) < ESPERA_MIN * 60_000) return resp({ coleta: c });

    const gravar = async (dados: Record<string, unknown>) => {
      const { error } = await sb.from("painel_dados").upsert({ colecao: "doc", id: "coleta", dados, atualizado_em: new Date().toISOString() }, { onConflict: "colecao,id" });
      if (error) throw error;
      return dados;
    };
    const pedido_em = new Date().toISOString();
    const coleta = await gravar({ status: "pedida", pedido_em });
    let falha = "";
    try {
      const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${TAREFA}/fire`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`, "Content-Type": "application/json",
          "anthropic-version": "2023-06-01", "anthropic-beta": "experimental-cc-routine-2026-04-01",
        },
        body: "{}", signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) {
        console.error("fire", r.status, (await r.text()).slice(0, 300));
        falha = r.status === 401 || r.status === 403 ? "O Claude recusou o token. Gere outro na tarefa e troque o COLETA_TOKEN."
          : r.status === 429 ? "Limite de uso do Claude atingido. Tente mais tarde." : `O Claude respondeu ${r.status}.`;
      }
    } catch (e) { console.error(e); falha = "Não consegui falar com o Claude agora."; }
    if (falha) {
      await gravar({ status: "erro", pedido_em, terminado_em: new Date().toISOString(), resumo: falha });
      return resp({ erro: falha }, 502);
    }
    return resp({ coleta });
  } catch (e) {
    console.error(e);
    return resp({ erro: "Falha ao pedir a coleta." }, 502);
  }
});
