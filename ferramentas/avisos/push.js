// Web Push sem biblioteca: cifra da mensagem (RFC 8291, aes128gcm) e assinatura VAPID (RFC 8292), só com WebCrypto.
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (t) => Uint8Array.from(atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const junta = (...p) => { const o = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };
const utf = (t) => new TextEncoder().encode(t);
const EC = { name: 'ECDH', namedCurve: 'P-256' }, ES = { name: 'ECDSA', namedCurve: 'P-256' };
async function hkdf(salt, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
// fixo: { salt, par } só no teste, para conferir com o exemplo da RFC.
export async function cifra(texto, p256dh, auth, fixo = {}) {
  const ua = deB64(p256dh), par = fixo.par || await crypto.subtle.generateKey(EC, true, ['deriveBits']), salt = fixo.salt || crypto.getRandomValues(new Uint8Array(16));
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), chaveUa = await crypto.subtle.importKey('raw', ua, EC, false, []);
  const segredo = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: chaveUa }, par.privateKey, 256));
  const ikm = await hkdf(deB64(auth), segredo, junta(utf('WebPush: info\0'), ua, as), 32);
  const cek = await hkdf(salt, ikm, utf('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, utf('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, junta(utf(texto), new Uint8Array([2]))));
  return junta(salt, new Uint8Array([0, 0, 16, 0, 65]), as, c);
}
export async function novasChaves() {
  const p = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', p.publicKey)), privada: await crypto.subtle.exportKey('jwk', p.privateKey) };
}
export async function vapid(endpoint, chaves, agora = Date.now()) {
  const corpo = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: 'https://dryver.ynfra.pro' }].map((o) => b64(utf(JSON.stringify(o)))).join('.');
  const k = await crypto.subtle.importKey('jwk', chaves.privada, ES, false, ['sign']);
  return `vapid t=${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, utf(corpo)))}, k=${chaves.publica}`;
}
// Devolve o status do serviço de push. 404 e 410: o aparelho cancelou os avisos.
export async function envia(ap, mensagem, chaves) {
  const r = await fetch(ap.endpoint, { method: 'POST', signal: AbortSignal.timeout(10000), body: await cifra(JSON.stringify(mensagem), ap.p256dh, ap.auth),
    headers: { Authorization: await vapid(ap.endpoint, chaves), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' } });
  await r.body?.cancel();
  return r.status;
}
