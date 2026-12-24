// Atualização automática: uma aba ou o app deixado aberto continua com o código antigo até recarregar.
// Compara a versão desta página com a do sw.js publicado. Mudou o site? Suba os dois números juntos (o teste confere).
export const VERSAO = 'dryver-v34';
const GUARDA = 'driver-retoma', JA = 'driver-atualizou';

// { versao, arquivos } quando há versão nova publicada; null se está em dia, sem internet ou se já tentou essa versão.
export async function versaoNova(prazo = 2500) {
  try {
    const r = await fetch('sw.js', { cache: 'no-store', signal: AbortSignal.timeout(prazo) });
    if (!r.ok) return null;
    const t = await r.text(), versao = t.match(/VERSAO = '([^']+)'/)?.[1];
    if (!versao || versao === VERSAO || sessionStorage.getItem(JA) === versao) return null;
    return { versao, arquivos: [...(t.match(/ARQUIVOS = \[([^\]]+)\]/)?.[1] || '').matchAll(/'([^']+)'/g)].map((m) => m[1]) };
  } catch { return null; }
}
// Baixa os arquivos novos por cima dos guardados pelo navegador e recarrega. estado volta em retoma().
export async function atualiza(nova, estado = null) {
  sessionStorage.setItem(JA, nova.versao);  // no máximo uma vez por versão, para nunca ficar recarregando
  if (estado) sessionStorage.setItem(GUARDA, JSON.stringify(estado));
  await Promise.race([
    Promise.allSettled([...nova.arquivos.map((a) => fetch(a, { cache: 'reload' })), navigator.serviceWorker?.getRegistration().then((r) => r?.update())]),
    new Promise((ok) => setTimeout(ok, 8000)),
  ]);
  location.reload();
  return new Promise(() => {});  // a página está saindo: nada depois disto roda
}
export function retoma() {
  try { const e = JSON.parse(sessionStorage.getItem(GUARDA)); sessionStorage.removeItem(GUARDA); return e; } catch { return null; }
}
