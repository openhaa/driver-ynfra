// Avisos no celular (web push): liga, desliga e testa neste aparelho. Quem envia é a função "avisos" do Supabase, todo dia às 9h.
import * as D from './dados.js';

export const temPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iphone = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const bytes = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const registro = () => D.comPrazo(navigator.serviceWorker.ready, 8000);
export const inscricao = async () => (temPush() ? (await registro()).pushManager.getSubscription() : null);
let chave = null;

export async function estado() {
  if (D.modoLocal) return { pode: false, texto: 'Os avisos só funcionam com o site ligado ao banco.' };
  if (!temPush()) return { pode: false, texto: iphone() && !instalado() ? 'No iPhone, abra o dryver pelo ícone da Tela de Início para ligar os avisos.' : 'Este navegador não recebe avisos.' };
  if (Notification.permission === 'denied') return { pode: false, texto: 'Os avisos estão bloqueados. Libere o dryver em Ajustes do iPhone › Notificações.' };
  const i = await inscricao().catch(() => null);
  if (i) return { pode: true, ligado: true, texto: 'Ligados neste aparelho. O dryver avisa às 9h quando algo estiver perto de vencer.' };
  // A chave vem antes do toque: no iPhone, pedir a permissão depois de uma espera falha.
  try { chave ||= await D.avisos('chave').then((r) => r.chave); } catch (e) { return { pode: false, texto: e.message }; }
  return { pode: true, ligado: false, texto: 'Receba um aviso quando uma manutenção ou conta estiver perto de vencer.' };
}
export async function liga() {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Sem a permissão do aparelho, os avisos não chegam.');
  const i = await (await registro()).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) }), j = i.toJSON();
  try { await D.ligarAparelho({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); } catch (e) { await i.unsubscribe(); throw e; }
  return testa();
}
export async function testa() { const i = await inscricao(), r = await D.avisos('teste', { endpoint: i.endpoint }); if (!r.enviados) throw new Error('O aparelho foi ligado, mas o aviso de teste não saiu. Tente de novo em instantes.'); }
export async function desliga() { const i = await inscricao(); if (!i) return; await D.desligarAparelho(i.endpoint); await i.unsubscribe(); }
