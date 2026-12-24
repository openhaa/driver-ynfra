// Edge Function "rota": procura lugares e calcula a rota com o trânsito previsto para a data e hora (TomTom).
// Segredo necessário (Edge Functions > Secrets): TOMTOM_API_KEY (conta grátis em developer.tomtom.com, sem cartão).
// Sem o segredo, responde { semChave: true } e o site usa OpenStreetMap + o histórico de corridas.
import { createClient } from "npm:@supabase/supabase-js@2";

const ORIGENS = ["https://dryver.ynfra.pro", "https://driver.ynfra.pro", "http://localhost:8765"];
const cors = (origem: string | null) => ({
  "Access-Control-Allow-Origin": origem && ORIGENS.includes(origem) ? origem : ORIGENS[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const ponto = (p: { lat?: unknown; lng?: unknown } | null) =>
  p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat as number) <= 90 && Math.abs(p.lng as number) <= 180
    ? { lat: p.lat as number, lng: p.lng as number } : null;

async function tomtom(caminho: string, params: Record<string, string>, chave: string) {
  const r = await fetch(`https://api.tomtom.com${caminho}?${new URLSearchParams({ ...params, key: chave })}`, { signal: AbortSignal.timeout(9000) });
  // A mensagem não leva a URL: ela tem a chave.
  if (!r.ok) throw new Error(r.status === 403 || r.status === 401 ? "Chave da TomTom recusada." : r.status === 429 ? "Limite da TomTom atingido." : "TomTom respondeu " + r.status);
  return await r.json();
}

// Estado no fim do nome quando não é São Paulo: o site só conhece os pedágios paulistas e avisa.
const UFS: Record<string, string> = { MG: "Minas Gerais", RJ: "Rio de Janeiro", PR: "Paraná", MS: "Mato Grosso do Sul" };
const estado = (a: any) => {
  const e = String(a?.countrySubdivisionName || a?.countrySubdivision || ""), nome = UFS[e] || e;
  return !nome || nome === "SP" || nome === "São Paulo" ? "" : ", " + nome;
};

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

    const chave = Deno.env.get("TOMTOM_API_KEY");
    if (!chave) return resp({ semChave: true });
    const corpo = await req.json();

    if (corpo.tipo === "lugares") {
      const q = String(corpo.q || "").trim().slice(0, 150);
      if (!q) return resp({ erro: "Endereço vazio." }, 400);
      const perto = ponto(corpo.perto);
      const j = await tomtom(`/search/2/search/${encodeURIComponent(q)}.json`,
        { countrySet: "BR", language: "pt-BR", limit: "5", ...(perto ? { lat: String(perto.lat), lon: String(perto.lng) } : {}) }, chave);
      return resp({
        lugares: (j.results || []).filter((x: any) => x.position).map((x: any) => ({
          nome: [x.poi?.name, x.address?.freeformAddress].filter(Boolean).join(" · ") + estado(x.address), lat: x.position.lat, lng: x.position.lon,
        })),
      });
    }
    if (corpo.tipo === "rota") {
      const de = ponto(corpo.de), para = ponto(corpo.para);
      if (!de || !para) return resp({ erro: "Pontos inválidos." }, 400);
      const saida = new Date(corpo.saida || Date.now());
      const futura = saida.getTime() > Date.now() + 60_000;  // a TomTom recusa hora que já passou
      const j = await tomtom(`/routing/1/calculateRoute/${de.lat},${de.lng}:${para.lat},${para.lng}/json`,
        { traffic: "true", travelMode: "car", routeType: "fastest", computeTravelTimeFor: "all", ...(futura ? { departAt: saida.toISOString() } : {}) }, chave);
      const s = j.routes?.[0]?.summary;
      const linha = (j.routes?.[0]?.legs || []).flatMap((l: any) => (l.points || []).map((p: any) => [p.longitude, p.latitude]));
      if (!s) return resp({ erro: "Rota não encontrada." }, 404);
      return resp({ km: s.lengthInMeters / 1000, minutos: s.travelTimeInSeconds / 60, livre: s.noTrafficTravelTimeInSeconds != null ? s.noTrafficTravelTimeInSeconds / 60 : null, linha });
    }
    return resp({ erro: "Pedido inválido." }, 400);
  } catch (e) {
    console.error(e);
    return resp({ erro: e instanceof Error ? e.message : "Falha ao calcular a rota." }, 502);
  }
});
