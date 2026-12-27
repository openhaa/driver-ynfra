// ---------- função ----------
const ORIGENS = ["https://dryver.ynfra.pro", "http://localhost:8765"];
const URL_SB = Deno.env.get("SUPABASE_URL")!;
const SECRETA = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const banco = createClient(URL_SB, SECRETA, { auth: { persistSession: false } });

async function tudo(tabela: string, campos = "*", filtro = (q: any) => q) {
  const l: any[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await filtro(banco.from(tabela).select(campos)).order(tabela === "painel_dados" ? "colecao" : "id").order("id").range(de, de + 999);
    if (error) throw new Error(tabela + ": " + error.message);
    l.push(...data);
    if (data.length < 1000) return l;
  }
}
async function config(id: string) {
  const { data, error } = await banco.from("avisos_config").select("valor").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.valor ?? null;
}
const guardaConfig = async (id: string, valor: unknown) => { const { error } = await banco.from("avisos_config").upsert({ id, valor }); if (error) throw new Error(error.message); };
// Cria as chaves no primeiro uso. Se dois pedidos chegarem juntos, vale a que entrou primeiro.
async function chaves() {
  const c = await config("vapid"); if (c) return c;
  await banco.from("avisos_config").upsert({ id: "vapid", valor: await novasChaves() }, { onConflict: "id", ignoreDuplicates: true });
  return await config("vapid");
}
async function manda(aparelhos: any[], msg: unknown) {
  const ks = await chaves(); let ok = 0;
  for (const a of aparelhos) {
    try {
      const s = await envia(a, msg, ks);
      if (s === 404 || s === 410) await banco.from("avisos_aparelhos").delete().eq("endpoint", a.endpoint);
      else if (s < 300) ok++; else console.error("push respondeu", s);
    } catch (e) { console.error("push falhou", (e as Error).message); }
  }
  return ok;
}
async function diario() {
  const aparelhos = await tudoAparelhos();
  if (!aparelhos.length) return { enviados: 0, motivo: "nenhum aparelho" };
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const [veiculos, abastecimentos, despesas, corridas, jornadas, caderno] = await Promise.all([
    tudo("veiculos", "id,nome,ativo"), tudo("abastecimentos", "id,veiculo_id,data,odometro"), tudo("despesas", "id,veiculo_id,data,tipo,valor,odometro"),
    tudo("corridas", "id,veiculo_id,data,km_inicio,km_fim", (q) => q.not("km_inicio", "is", null)), tudo("jornadas", "id,veiculo_id,inicio,fim,km_inicio,km_fim"),
    tudo("painel_dados", "colecao,id,dados", (q) => q.in("colecao", ["manut_item", "manut_servico", "conta_carro"])),
  ]);
  const de = (c: string) => caderno.filter((x) => x.colecao === c).map((x) => ({ ...x.dados, id: x.id }));
  const itens = de("manut_item"), servicos = de("manut_servico"), contas = de("conta_carro"), ativos = veiculos.filter((v) => v.ativo !== false);
  const planos = ativos.flatMap((v) => plano(v.id, itens, despesas, servicos, contas, ritmo(leituras(v.id, { abastecimentos, despesas, corridas, jornadas }), hoje), hoje));
  const { novos, marcas } = avisosDoDia(planos, contas.filter((c) => !c.pago_em && ativos.some((v) => v.id === c.veiculo_id)), (await config("enviados")) || {}, hoje);
  const t = textoAviso(novos);
  const ok = t ? await manda(aparelhos, { ...t, url: "/#carro" }) : 0;
  if (!t || ok) await guardaConfig("enviados", marcas); // nada chegou: tenta de novo amanhã
  return { avisos: novos.length, enviados: ok };
}
const tudoAparelhos = async () => { const { data, error } = await banco.from("avisos_aparelhos").select("endpoint,p256dh,auth"); if (error) throw new Error(error.message); return data; };

Deno.serve(async (req) => {
  const origem = req.headers.get("origin");
  const h = { "Access-Control-Allow-Origin": origem && ORIGENS.includes(origem) ? origem : ORIGENS[0], "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const resp = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { ...h, "Content-Type": "application/json" } });
  try {
    const corpo = await req.json().catch(() => ({}));
    // O agendamento do banco se identifica pelo segredo; o site, pelo login de um membro.
    if (corpo.acao === "diario") {
      const s = (await config("cron"))?.segredo;
      if (!s || req.headers.get("x-segredo") !== s) return resp({ erro: "Sem permissão." }, 403);
      return resp(await diario());
    }
    const sb = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const { data: membro, error } = await sb.rpc("eh_membro");
    if (error || !membro) return resp({ erro: "Usuário sem permissão." }, 403);
    if (corpo.acao === "chave") return resp({ chave: (await chaves()).publica });
    if (corpo.acao === "teste") {
      const meu = (await tudoAparelhos()).filter((a) => a.endpoint === corpo.endpoint);
      if (!meu.length) return resp({ erro: "Este aparelho não está ligado." }, 404);
      return resp({ enviados: await manda(meu, { titulo: "Avisos ligados", corpo: "O dryver avisa por aqui quando algo do carro estiver perto de vencer.", url: "/#carro" }) });
    }
    return resp({ erro: "Pedido inválido." }, 400);
  } catch (e) {
    console.error(e);
    return resp({ erro: "Falha nos avisos." }, 500);
  }
});
