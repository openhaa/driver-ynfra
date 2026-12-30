// Tutorial guiado: destaca uma parte da tela, ofusca o resto e explica num balão. Usado no site e no painel.
// Não preenche nem grava nada nos formulários: os exemplos são desenhados por cima dos campos.
// Os textos ficam em tutorial-textos.js. Tela ou função nova ganha os passos lá, na mesma entrega.

// ---------- o que já foi visto ----------
export const VAZIO = { desde: 0, desligado: false, vistos: [] };
export const limpaEstado = (e) => ({ desde: Number(e?.desde) || 0, desligado: !!e?.desligado, vistos: Array.isArray(e?.vistos) ? [...new Set(e.vistos.filter((x) => typeof x === 'string'))] : [] });
/** Junta o que está no aparelho com o que está na conta. "desde" marca o último recomeço: o mais novo vale sozinho. */
export function juntaEstados(a, b) {
  a = limpaEstado(a); b = limpaEstado(b);
  if (a.desde !== b.desde) return a.desde > b.desde ? a : b;
  return { desde: a.desde, desligado: a.desligado || b.desligado, vistos: [...new Set([...a.vistos, ...b.vistos])] };
}
export const passosNovos = (guia, vistos) => guia.passos.filter((p) => !p.comum || !vistos.includes('c:' + p.comum));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const visivel = (el) => !!el && el.getClientRects().length > 0;
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function uniao(els) {
  const rs = els.map((e) => e.getBoundingClientRect());
  return { x: Math.min(...rs.map((r) => r.left)), y: Math.min(...rs.map((r) => r.top)), r: Math.max(...rs.map((r) => r.right)), b: Math.max(...rs.map((r) => r.bottom)) };
}
const DEDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.5V5a1.8 1.8 0 0 1 3.6 0v5l4.7.9a2.6 2.6 0 0 1 2.1 2.9l-.5 3.7A4 4 0 0 1 15 21h-2.6a4 4 0 0 1-3-1.4L5.3 15a1.6 1.6 0 0 1 2.2-2.3z" fill="#fff" stroke="#0b0a14" stroke-width="1.2" stroke-linejoin="round"/></svg>';

// op: { guias, ler, salvar, aviso, caixa, pagina, topo }
//   ler/salvar  o que já foi visto, guardado na conta da pessoa.
//   caixa()     a janela aberta por cima da página (é ela que rola), ou null.
//   pagina()    onde procurar os alvos quando não há janela aberta.
//   topo(agora) altura de uma barra que prende no alto da página (padrão: 0). Com agora = true, só se ela já estiver presa.
export function criaTutorial({ guias, ler, salvar, aviso, caixa, pagina, topo = () => 0 }) {
  let estado = { ...VAZIO }, chave = null, pronto = false, relogio = 0, fila = Promise.resolve();
  const pulados = new Set(); // "Pular" vale até a próxima vez que o dryver for aberto
  let vivo = null;           // tutorial em andamento

  // ---------- guardar ----------
  const lerAparelho = () => { try { return JSON.parse(localStorage.getItem(chave) || 'null'); } catch { return null; } };
  const guardaAparelho = () => { try { localStorage.setItem(chave, JSON.stringify(estado)); } catch { /* sem espaço */ } };
  // Relê a conta antes de gravar, para não apagar o que foi visto em outro aparelho enquanto este estava aberto.
  function guarda() {
    const dono = chave; guardaAparelho();
    fila = fila.then(async () => {
      if (chave !== dono) return;
      const daConta = await ler(); if (chave !== dono) return;
      estado = juntaEstados(estado, daConta); guardaAparelho(); await salvar(estado);
    }).catch((e) => console.warn('tutorial:', e.message));
  }
  async function iniciar(usuario) {
    const minha = 'dryver-tutorial-' + (usuario?.id || 'local');
    chave = minha; pronto = false; pulados.clear(); estado = limpaEstado(lerAparelho());
    try { const c = await ler(); if (chave === minha) { estado = juntaEstados(estado, c); guardaAparelho(); } } catch (e) { console.warn('tutorial:', e.message); }
    if (chave === minha) pronto = true; // só mostra balões depois de saber o que já foi visto em outro aparelho
  }

  // ---------- achar as partes da tela ----------
  const raiz = () => caixa() || pagina();
  const primeiro = (lista) => [...lista].find(visivel) || null;
  function achaUm(alvo) {
    const r = raiz(); if (!r) return null;
    const [, tipo, resto] = alvo.match(/^(campo|secao|grupo|pai):(.+)$/s) || [null, '', alvo];
    const porNome = (n) => r.querySelector(`[name="${n}"]`);
    if (tipo === 'campo') { const c = porNome(resto); return [c?.closest('label') || c].find(visivel) || null; }
    if (tipo === 'grupo') return [porNome(resto)?.closest('.campo, .chips')].find(visivel) || null;
    if (tipo === 'pai') return [r.querySelector(resto)?.parentElement].find(visivel) || null;
    if (tipo === 'secao') return primeiro([...r.querySelectorAll('section')].filter((s) => s.querySelector('h2, h3')?.textContent.includes(resto)));
    return primeiro(r.querySelectorAll(resto));
  }
  const acha = (alvo) => [alvo].flat().filter(Boolean).map(achaUm).filter(Boolean);
  const temAlvo = (p) => !p.alvo || acha(p.alvo).length > 0;
  const cabe = (id) => acha(guias[id].exige || guias[id].passos.find((p) => p.alvo)?.alvo).length > 0;

  // ---------- quando aparece ----------
  /** Mostra o primeiro guia da lista que cabe na tela e ainda não foi visto. vale() confere se a tela ainda é a mesma. */
  function confere(ids, vale = () => true) {
    clearTimeout(relogio);
    if (!pronto || estado.desligado || !ids.length) return;
    const onde = caixa(), h = location.hash;
    relogio = setTimeout(() => {
      if (vivo || document.hidden || caixa() !== onde || location.hash !== h || !vale()) return;
      const id = ids.filter(cabe).find((x) => !estado.vistos.includes(x));
      if (!id || pulados.has(id)) return;
      comeca([id], passosNovos(guias[id], estado.vistos), true);
    }, 450);
  }
  function rever(ids) {
    clearTimeout(relogio);
    const cabem = ids.filter(cabe);
    if (!cabem.length) return aviso('Esta parte ainda não tem explicação.');
    // Dois guias juntos podem repetir um passo comum: fica só o primeiro.
    const ja = new Set();
    comeca(cabem, cabem.flatMap((id) => guias[id].passos).filter((p) => !p.comum || (!ja.has(p.comum) && ja.add(p.comum))), false);
  }

  // ---------- o balão ----------
  function comeca(ids, passos, primeiraVez) {
    passos = passos.filter(temAlvo);
    if (!passos.some((p) => p.alvo)) return;
    fim();
    const cx = document.createElement('dialog');
    cx.id = 'tutorial'; cx.setAttribute('aria-labelledby', 'tutTitulo'); cx.setAttribute('aria-describedby', 'tutTexto');
    cx.innerHTML = `<i class="tut-vidro"></i><i class="tut-vidro"></i><i class="tut-vidro"></i><i class="tut-vidro"></i><div class="tut-foco"></div><div class="tut-exemplos" aria-hidden="true"></div><div class="tut-dedo" aria-hidden="true">${DEDO}</div>
      <div class="tut-balao"><div class="tut-corpo" aria-live="polite"></div>
        <div class="tut-botoes"><button type="button" class="tut-bt" data-t="volta">Voltar</button><button type="button" class="tut-bt principal" data-t="vai"></button></div>
        <div class="tut-sair">${primeiraVez ? '<button type="button" data-t="pular">Pular explicação</button><button type="button" data-t="nunca">Nunca mais mostrar</button>' : '<button type="button" data-t="fechar">Fechar explicação</button>'}</div></div>`;
    document.body.appendChild(cx);
    const janela = caixa(), rolo = janela || document.scrollingElement;
    vivo = { cx, ids, passos, primeiraVez, i: 0, janela, rolo, topo: rolo.scrollTop, foco: null, hash: location.hash, quadro: 0, relogios: [] };
    if (!janela) document.body.style.paddingBottom = '60vh'; // folga para o fim da página também subir
    cx.showModal();
    cx.addEventListener('cancel', (e) => { e.preventDefault(); sai('pular'); });
    cx.addEventListener('close', () => { if (vivo?.cx === cx) sai('pular'); }); // o navegador pode fechar sem perguntar
    cx.addEventListener('click', (e) => {
      const t = e.target.closest('[data-t]')?.dataset.t;
      if (t === 'vai' || (!t && e.target.closest('.tut-foco'))) anda(1);
      else if (t === 'volta') anda(-1);
      else if (t) sai(t);
    });
    // A tecla não chega à página: no painel, Esc também fecharia a folha de baixo.
    cx.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'ArrowRight') anda(1); if (e.key === 'ArrowLeft') anda(-1); });
    mostra();
    const gira = () => {
      if (vivo?.cx !== cx) return;
      if (location.hash !== vivo.hash || caixa() !== janela) return fim();
      desenha(); vivo.quadro = requestAnimationFrame(gira);
    };
    gira();
  }
  function anda(n) {
    if (!vivo || Date.now() - vivo.mudou < 350) return; // toque duplo não pula um balão
    let j = vivo.i + n;
    while (vivo.passos[j] && !temAlvo(vivo.passos[j])) j += n; // a tela mudou e esta parte sumiu
    if (j < 0) return;
    if (j >= vivo.passos.length) return sai('fim');
    vivo.i = j; mostra();
  }
  function sai(como) {
    const v = vivo; if (!v) return;
    if (v.primeiraVez && como === 'pular') v.ids.forEach((id) => pulados.add(id));
    if (como === 'fim' || como === 'nunca') {
      const comuns = v.passos.slice(0, como === 'fim' ? undefined : v.i + 1).filter((p) => p.comum).map((p) => 'c:' + p.comum);
      const vistos = [...new Set([...estado.vistos, ...v.ids, ...comuns])];
      if (vistos.length !== estado.vistos.length) { estado = { ...estado, vistos }; guarda(); }
    }
    fim();
    v.rolo.scrollTo({ top: v.topo, behavior: calmo() ? 'auto' : 'smooth' });
    if (como === 'nunca') aviso('Certo. Para rever, toque no ?.');
  }
  function fim() {
    const v = vivo; if (!v) return;
    vivo = null; cancelAnimationFrame(v.quadro); v.relogios.forEach(clearTimeout);
    v.cx.close(); v.cx.remove();
    document.body.style.paddingBottom = ''; if (v.janela) v.janela.style.transform = '';
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) document.activeElement.blur(); // não abre o teclado sozinho
  }

  function mostra() {
    const v = vivo, p = v.passos[v.i], $ = (s) => v.cx.querySelector(s), ultimo = v.i === v.passos.length - 1;
    v.relogios.forEach(clearTimeout); v.relogios = [];
    v.mudou = Date.now(); v.parado = 0; v.pronto = false; v.antes = null;
    $('.tut-balao').classList.remove('visivel'); $('.tut-exemplos').innerHTML = ''; $('.tut-dedo').classList.remove('visivel');
    $('.tut-corpo').innerHTML = `<h2 id="tutTitulo">${esc(p.titulo)}</h2><p id="tutTexto">${esc(p.texto)}</p>${p.digita ? '<p class="tut-nota">O que aparece colorido é só um exemplo. Nada foi preenchido.</p>' : ''}
      ${v.passos.length > 1 ? `<div class="tut-conta"><span class="tut-barra"><i style="width:${((v.i + 1) / v.passos.length) * 100}%"></i></span>${v.i + 1} de ${v.passos.length}</div>` : ''}`;
    $('[data-t="volta"]').hidden = v.i === 0;
    $('[data-t="vai"]').textContent = ultimo ? 'Entendi' : 'Próximo';
    $('[data-t="vai"]').focus({ preventScroll: true });
    if (p.alvo) rolaAte(acha(p.alvo));
  }
  const janelaDoRolo = (agora) => {
    if (vivo.janela) { const r = vivo.janela.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom }; }
    return { x: 0, y: topo(agora), r: innerWidth, b: innerHeight };
  };
  function rolaAte(els) {
    if (!els.length) return;
    const jan = vivo.janela, rolo = vivo.rolo;
    if (jan) jan.style.transform = '';
    // Preso na tela (barra, menu, botões do rodapé do formulário): não adianta rolar.
    for (let e = els[0]; e && e !== rolo; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return;
    // Tabela larga: traz o alvo para dentro da tela também na horizontal.
    const lado = els[0].getBoundingClientRect(); if (lado.left < 0 || lado.right > innerWidth) els[0].scrollIntoView({ block: 'nearest', inline: 'center' });
    const j = janelaDoRolo(), a = uniao(els), alt = a.b - a.y, tem = j.b - j.y;
    // alvo pequeno fica perto do meio, mas alto o bastante para o balão caber embaixo; alvo grande encosta no topo
    const balao = vivo.cx.querySelector('.tut-balao').offsetHeight, sobe = innerHeight - balao - 50 - alt - j.y;
    const falta = a.y - j.y - Math.max(16, Math.min((tem - alt) / 2, sobe)), resta = rolo.scrollHeight - rolo.clientHeight - rolo.scrollTop;
    // formulário curto não rola o bastante: sobe a janela inteira só enquanto este balão está aberto
    if (jan && falta > resta && a.b - resta + balao + 50 > innerHeight && a.y - resta < balao + 50) jan.style.transform = `translateY(${resta - falta}px)`;
    rolo.scrollBy({ top: falta, behavior: calmo() ? 'auto' : 'smooth' });
  }

  // ---------- desenho, a cada quadro ----------
  function desenha() {
    const v = vivo, p = v.passos[v.i], els = p.alvo ? acha(p.alvo) : [];
    const W = innerWidth, H = innerHeight, F = 8, $ = (s) => v.cx.querySelector(s);
    let alvo = null;
    if (els.length) {
      const a = uniao(els), j = janelaDoRolo(true);
      let preso = false; for (let e = els[0]; e && e !== v.rolo; e = e.parentElement) preso ||= /fixed|sticky/.test(getComputedStyle(e).position);
      const alto = preso && !v.janela ? 0 : j.y;
      alvo = { x: Math.max(a.x - F, j.x + 3, 3), y: Math.max(a.y - F, alto + 3, 3), r: Math.min(a.r + F, j.r - 3, W - 3), b: Math.min(a.b + F, j.b - 3, H - 3) };
      if (alvo.b < alvo.y || alvo.r < alvo.x) alvo = null; // ainda fora da janela, a caminho
    }
    const marca = alvo ? [alvo.x, alvo.y, alvo.r, alvo.b].map(Math.round).join() : '-';
    v.parado = marca === v.antes ? v.parado + 1 : 0; const mexeu = v.antes !== marca; v.antes = marca;
    if (!v.pronto && (v.parado >= 5 || Date.now() - v.mudou > 2500)) { v.pronto = true; v.balao = null; exemplos(p); }
    if (v.pronto && (mexeu || !v.balao || v.balao.W !== W || v.balao.H !== H)) v.balao = poeBalao(alvo, W, H);
    if (alvo && v.balao?.corta) alvo.b = Math.max(alvo.y + 44, Math.min(alvo.b, v.balao.corta));

    // o foco desliza de um alvo para o outro
    const meta = alvo || { x: W / 2, y: H / 2, r: W / 2, b: H / 2 }, agora = performance.now(), passo = calmo() || !v.foco ? 1 : 1 - Math.exp((v.instante - agora) / 70);
    v.instante = agora;
    const f = v.foco ||= { ...meta };
    for (const k of ['x', 'y', 'r', 'b']) { f[k] += (meta[k] - f[k]) * passo; if (Math.abs(meta[k] - f[k]) < 0.5) f[k] = meta[k]; }
    const poe = (el, x, y, w, h) => { el.style.transform = `translate(${x}px, ${y}px)`; el.style.width = Math.max(0, w) + 'px'; el.style.height = Math.max(0, h) + 'px'; };
    const [cima, baixo, esq, dir] = v.cx.querySelectorAll('.tut-vidro');
    poe(cima, 0, 0, W, f.y); poe(baixo, 0, f.b, W, H - f.b); poe(esq, 0, f.y, f.x, f.b - f.y); poe(dir, f.r, f.y, W - f.r, f.b - f.y);
    poe($('.tut-foco'), f.x, f.y, f.r - f.x, f.b - f.y);
    $('.tut-foco').classList.toggle('sem-alvo', !p.alvo);

    for (const g of $('.tut-exemplos').children) {
      const c = campoDoExemplo(g.dataset.campo)?.getBoundingClientRect(); g.hidden = !c || !alvo || c.bottom > alvo.b + 1 || c.top < alvo.y;
      if (!g.hidden) poe(g, c.left, c.top, c.width, c.height);
    }
    const botao = v.pronto && p.toque && (p.toque === true ? els[0] : acha(p.toque)[0]);
    $('.tut-dedo').classList.toggle('visivel', !!botao);
    if (botao) { const r = botao.getBoundingClientRect(); $('.tut-dedo').style.transform = `translate(${Math.min(r.left + r.width / 2, W - 36)}px, ${Math.min(r.top + r.height / 2, H - 40)}px)`; }
  }
  function poeBalao(a, W, H) {
    const b = vivo.cx.querySelector('.tut-balao'), w = b.offsetWidth, h = b.offsetHeight, M = 12, V = 16;
    const lim = (n, max) => Math.max(M, Math.min(n, max));
    const est = getComputedStyle(vivo.cx), cima = M + (parseFloat(est.paddingTop) || 0), baixo = M + (parseFloat(est.paddingBottom) || 0);
    let x, y, corta = 0;
    if (!a) { x = (W - w) / 2; y = Math.max(cima, (H - h) / 2); }
    else {
      x = lim((a.x + a.r) / 2 - w / 2, W - w - M); y = lim((a.y + a.b) / 2 - h / 2, H - h - baixo);
      if (a.b + V + h <= H - baixo) y = a.b + V;
      else if (a.y - V - h >= cima) y = a.y - V - h;
      else if (a.r + V + w <= W - M) x = a.r + V;
      else if (a.x - V - w >= M) x = a.x - V - w;
      else { y = H - h - baixo; corta = y - V; } // alvo maior que a tela: o balão fica embaixo e o destaque termina antes dele
    }
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.classList.add('visivel');
    return { W, H, corta };
  }

  // ---------- exemplo sendo digitado ----------
  const campoDoExemplo = (n) => raiz()?.querySelector(`[name="${n}"]`);
  function exemplos(p) {
    if (!p.digita) return;
    const v = vivo, area = v.cx.querySelector('.tut-exemplos'); let espera = 250;
    for (const [n, texto] of Object.entries(p.digita)) {
      if (!visivel(campoDoExemplo(n))) continue;
      const g = document.createElement('div'); g.dataset.campo = n; g.innerHTML = '<span></span>'; area.appendChild(g);
      const s = g.firstChild;
      if (calmo()) { s.textContent = texto; continue; }
      for (let i = 1; i <= texto.length; i++) v.relogios.push(setTimeout(() => { s.textContent = texto.slice(0, i); }, espera += 45));
      espera += 250;
    }
  }

  return {
    iniciar, confere, rever, fim: () => { clearTimeout(relogio); fim(); },
    parar: () => { clearTimeout(relogio); chave = null; pronto = false; fim(); },
    ligado: () => !estado.desligado,
    /** Liga ou desliga os balões automáticos. Religar conta como recomeço da marca, para valer também no outro aparelho. */
    liga(sim) { estado = { desde: sim ? Date.now() : estado.desde, desligado: !sim, vistos: estado.vistos }; guarda(); },
    recomeca() { pulados.clear(); estado = { desde: Date.now(), desligado: false, vistos: [] }; guarda(); },
  };
}
