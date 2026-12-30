// Aba "Carro": plano de manutenção, contas com vencimento, histórico, custo do ano e ficha. As contas ficam em manutencao.js.
import * as R from './regras.js';
import * as D from './dados.js';
import * as C from './calculo.js';
import * as M from './manutencao.js';
import { criaPdf } from './pdf.js';
import { linkWhats } from './orcamentos.js';

const T = globalThis.dryverTags, O = globalThis.dryverOlho;  // O.reais some com o olho fechado; o PDF usa R.reais
const COR = { vencido: 'ruim', proximo: 'perto', ok: 'bom', pago: 'bom' }, ROT = { vencido: 'Vencido', proximo: 'Próximo', ok: 'Em dia', pago: 'Paga', sem_registro: 'Sem registro', sem_intervalo: 'Sem intervalo' };
const br = (d) => (d ? d.split('-').reverse().join('/') : '');
const km = (n) => Math.round(n).toLocaleString('pt-BR') + ' km';
const inteiro = (v) => { const n = R.num(v); return n == null ? null : Math.round(n); };

// x: o que a tela principal empresta (estado, janelas e campos), para não haver importação em círculo.
export function criaCarro(x) {
  const { E, $, app, esc, abrir, fechar, aviso, confirmar, campo, chips, leForm, casca, recarregar, atualizaTela, icones: I, veiculoPadrao, veiculoNome, preparaMiniatura, preparaFoto, comprovantes, tiraComprovantes } = x;
  let carro = null, verTudo = false, verPagas = false;
  const vAtual = () => (E.veiculos.some((v) => v.id === carro) ? carro : veiculoPadrao());
  const deCarro = (l, v) => l.filter((i) => i.veiculo_id === v);
  function dados(v = vAtual()) {
    const hoje = R.hojeLocal(), r = M.ritmo(M.leituras(v, E), hoje);
    return { v, hoje, r, plano: M.plano(v, E.itensManut, E.despesas, E.servicos, E.contas, r, hoje), hist: M.historico(v, E.despesas, E.servicos, E.contas),
      contas: deCarro(E.contas, v).map((c) => ({ c, s: M.situacaoConta(c, hoje) })).sort((a, b) => a.c.vencimento.localeCompare(b.c.vencimento)), ficha: E.fichas.find((f) => f.id === v) || {} };
  }
  const selo = (e) => `<span class="selo est-${COR[e] || 'nada'}">${ROT[e]}</span>`;
  async function pronto(msg, erro = false) { fechar(); await recarregar(); atualizaTela(); aviso(msg, erro); }
  // Trava o botão durante a gravação; em caso de erro a janela continua aberta para tentar de novo.
  const aoSalvar = (d, fn) => { $('form', d).onsubmit = async (ev) => { ev.preventDefault(); const b = $('button.primario', ev.target); b.disabled = true; try { if (await fn(leForm(ev.target), ev.target) === false) b.disabled = false; } catch (e) { console.error(e); aviso(e.message, true); b.disabled = false; } }; $('#cancelar', d).onclick = fechar; };
  const acoes = (apagar, rotulo = 'Salvar') => `<div class="acoes">${apagar ? '<button type="button" class="btn perigo esq" id="apagar">Apagar</button>' : ''}<button type="button" class="btn fantasma" id="cancelar">Cancelar</button><button class="btn primario">${rotulo}</button></div>`;

  // ---------- aviso na tela inicial ----------
  function resumoInicio() {
    const l = [];
    for (const v of E.veiculos.filter((z) => z.ativo !== false)) {
      const d = dados(v.id);
      d.plano.filter((s) => s.estado === 'vencido' || s.estado === 'proximo').forEach((s) => l.push({ e: s.estado, n: s.item.nome, t: M.textoSituacao(s) }));
      d.contas.filter(({ s }) => s.estado === 'vencido' || s.estado === 'proximo').forEach(({ c, s }) => l.push({ e: s.estado, n: nomeConta(c), t: s.texto }));
    }
    if (!l.length) return '';
    l.sort((a, b) => (a.e === b.e ? 0 : a.e === 'vencido' ? -1 : 1));
    return `<section class="cartao"><div class="linha"><h3>Cuidar do carro</h3><a class="btn pequeno fantasma" href="#carro">Abrir</a></div>
      <ul class="lista compacta">${l.slice(0, 3).map((i) => `<li data-ir-carro><div class="det"><div class="t">${esc(i.n)}</div><div class="o quebra">${esc(i.t)}</div></div>${selo(i.e)}</li>`).join('')}</ul>
      ${l.length > 3 ? `<div class="fraco">e mais ${l.length - 3}</div>` : ''}</section>`;
  }

  // ---------- tela ----------
  function tela() {
    const v = vAtual();
    if (!v) { casca('<section class="cartao"><p class="vazio">Cadastre um carro em <a href="#ajustes">Ajustes</a> para começar.</p></section>'); return; }
    const d = dados(v), f = d.ficha, ativos = E.veiculos.filter((z) => z.ativo !== false || z.id === v);
    const abertas = d.contas.filter((z) => z.s.estado !== 'pago'), pagas = d.contas.filter((z) => z.s.estado === 'pago').reverse();
    const pendentes = d.plano.some((s) => s.estado === 'vencido' || s.estado === 'proximo');
    const linhaConta = ({ c, s }) => `<li data-conta="${esc(c.id)}"><div class="det"><div class="t">${esc(nomeConta(c))}</div><div class="o quebra">${esc(s.texto)}</div></div><div class="tot">${O.reais(c.valor)}<small>${s.estado === 'ok' ? '' : selo(s.estado)}</small></div></li>`;
    const hist = verTudo ? d.hist : d.hist.slice(0, 5);
    casca(`
      ${ativos.length > 1 ? `<div class="filtros"><select id="c-carro" aria-label="Carro">${ativos.map((z) => `<option value="${z.id}" ${z.id === v ? 'selected' : ''}>${esc(z.nome)}</option>`).join('')}</select></div>` : ''}
      <section class="cartao"><div class="ficha">${f.foto ? `<img src="${esc(f.foto)}" alt="">` : `<div class="ic">${I.carro}</div>`}
        <div class="det"><h2>${esc(veiculoNome(v))}</h2><div class="fraco">${esc([f.versao, [f.ano_fab, f.ano_modelo].filter(Boolean).join('/'), f.cambio].filter(Boolean).join(' · ')) || 'Complete a ficha do carro'}</div></div>
        <button class="btn pequeno fantasma" id="c-ficha">Ficha</button></div>
        ${d.r.km ? `<div class="grade-2" style="margin-top:12px"><div class="metrica"><div class="rotulo">Último km</div><div class="valor">${km(d.r.km)}</div><div class="sub">em ${br(d.r.data)}</div></div>
        <div class="metrica"><div class="rotulo">Seu ritmo</div><div class="valor">${d.r.porDia ? km(d.r.porDia * 30) : '—'}</div><div class="sub">por mês</div></div></div>` : ''}</section>
      <section class="cartao"><div class="linha"><h2>Plano de manutenção</h2>${d.plano.length ? `<button class="btn pequeno fantasma" id="c-item">${I.mais} Item</button>` : ''}</div>
        ${d.plano.length ? `<ul class="lista compacta">${d.plano.map((s) => `<li data-item="${esc(s.item.id)}"><div class="det"><div class="t">${esc(s.item.nome)}</div><div class="o quebra">${esc(M.textoSituacao(s))}</div></div>${selo(s.estado)}</li>`).join('')}</ul>
        <div class="${pendentes ? 'grade-2' : ''}" style="margin-top:12px"><button class="btn primario largo" id="c-feito">Marcar como feito</button>${pendentes ? '<button class="btn largo" id="c-mec">Enviar ao mecânico</button>' : ''}</div>`
    : '<p class="mudo">Acompanhe óleo, filtros, freios, pneus e outros serviços, cada um com o seu limite de km e de meses.</p><button class="btn primario largo" id="c-criar" style="margin-top:12px">Montar o plano</button>'}</section>
      <section class="cartao"><div class="linha"><h2>Contas do carro</h2><button class="btn pequeno fantasma" id="c-conta">${I.mais} Conta</button></div>
        ${abertas.length ? `<ul class="lista compacta">${abertas.map(linhaConta).join('')}</ul>` : '<p class="mudo">Nenhuma conta a pagar. Cadastre IPVA, licenciamento, seguro, multas e parcelas.</p>'}
        ${pagas.length ? `<button class="btn pequeno fantasma" id="c-pagas">${verPagas ? 'Esconder' : 'Ver'} pagas (${pagas.length})</button>${verPagas ? `<ul class="lista compacta">${pagas.map(linhaConta).join('')}</ul>` : ''}` : ''}</section>
      <section class="cartao"><div class="linha"><h2>Histórico de manutenção</h2>${d.hist.length ? '<button class="btn pequeno fantasma" id="c-pdf">PDF</button>' : ''}</div>
        ${hist.length ? `<ul class="lista compacta">${hist.map((h) => `<li data-serv="${esc(h.id)}"><div class="det"><div class="t">${esc(nomeServico(h))}</div><div class="o quebra">${esc([br(h.data), h.km ? km(h.km) : '', h.local, temComp(h.id) ? 'com comprovante' : ''].filter(Boolean).join(' · '))}</div>${h.extra?.garantia_ate && h.extra.garantia_ate >= d.hoje ? `<div class="o">garantia até ${br(h.extra.garantia_ate)}</div>` : ''}</div><div class="tot">${O.reais(h.extra?.total ?? h.valor)}</div></li>`).join('')}</ul>
        ${d.hist.length > 5 ? `<button class="btn pequeno fantasma" id="c-tudo">${verTudo ? 'Mostrar menos' : `Ver tudo (${d.hist.length})`}</button>` : ''}` : '<p class="mudo">Os serviços marcados como feitos aparecem aqui.</p>'}</section>
      <section class="cartao"><h2>Custo do ano</h2><p class="mudo">Quanto o carro custa para rodar e quanto sai do bolso, com projeção.</p><button class="btn largo" id="c-custo" style="margin-top:12px">Calcular</button></section>`);
    const liga = (id, fn) => $(id, app)?.addEventListener('click', fn);
    $('#c-carro', app)?.addEventListener('change', (e) => { carro = e.target.value; verTudo = verPagas = false; atualizaTela(); });
    liga('#c-ficha', () => formFicha(v)); liga('#c-criar', () => formPlano(v)); liga('#c-item', () => formPlano(v)); liga('#c-feito', () => formFeito(v)); liga('#c-mec', () => enviaMecanico(d));
    liga('#c-conta', () => formConta(v)); liga('#c-pagas', () => { verPagas = !verPagas; atualizaTela(); }); liga('#c-tudo', () => { verTudo = !verTudo; atualizaTela(); });
    liga('#c-pdf', () => pdfHistorico(d)); liga('#c-custo', (e) => verCusto(v, e.currentTarget));
    app.querySelectorAll('[data-item]').forEach((li) => { li.onclick = () => verItem(d.plano.find((s) => s.item.id === li.dataset.item)); });
    app.querySelectorAll('[data-conta]').forEach((li) => { li.onclick = () => verConta(E.contas.find((c) => c.id === li.dataset.conta)); });
    app.querySelectorAll('[data-serv]').forEach((li) => { li.onclick = () => formFeito(v, { h: d.hist.find((h) => h.id === li.dataset.serv) }); });
  }
  const temComp = (id) => E.comprovantes.some((c) => c.despesa_id === id);
  const nomeItem = (v, k) => E.itensManut.find((i) => i.veiculo_id === v && i.k === k)?.nome || M.servico(k)?.nome || k;
  const nomeServico = (h) => (h.extra?.itens?.length ? h.extra.itens.map((k) => nomeItem(h.veiculo_id, k)).join(', ') : h.descricao || h.tipo);
  const nomeConta = (c) => [c.tipo === 'Outro' && c.descricao ? c.descricao : c.tipo, c.parcela ? `${c.parcela}/${c.parcelas}` : '', c.tipo !== 'Outro' ? c.descricao : ''].filter(Boolean).join(' · ');

  // ---------- plano ----------
  // Escolhe os serviços a acompanhar; os que já estão no plano não aparecem.
  function formPlano(v) {
    const ja = new Set(deCarro(E.itensManut, v).map((i) => i.k)), faltam = M.SERVICOS.filter((s) => !ja.has(s.k)), prim = !ja.size, fab = M.temFabrica(veiculoNome(v));
    abrir(`<form class="pilha" novalidate data-guia="plano"><h2>${prim ? 'Montar o plano' : 'Novo item'}</h2>
      <p class="mudo">Escolha o que acompanhar.${fab ? '' : ' Depois, toque em cada item para pôr o intervalo do manual do carro.'}</p>
      <div class="chips">${faltam.map((s) => `<label><input type="checkbox" name="i_${s.k}" ${prim ? 'checked' : ''}><span>${esc(s.nome)}</span></label>`).join('')}</div>
      ${campo('Outro serviço (opcional)', '<input name="outro" maxlength="40" placeholder="ex.: palheta do limpador">')}
      ${fab ? `${campo('Intervalos', `<select name="uso"><option value="severo">Nissan, uso severo (trânsito pesado e uso comercial)</option><option value="normal">Nissan, uso normal</option><option value="">Deixar em branco</option></select>`)}
      <div class="fraco">Vêm do livreto da Nissan para carros flex, de maio de 2015. Confira no capítulo 10 do manual do seu Versa e corrija o que mudou. Câmbio, troca de pneus e bateria ficam em branco.</div>` : ''}${acoes(false, 'Adicionar')}</form>`, (d) => aoSalvar(d, async (r) => {
      const novos = faltam.filter((s) => r['i_' + s.k]).map((s) => ({ k: s.k, nome: s.nome, tipo: s.tipo })), o = r.outro?.trim();
      if (o) novos.push({ k: 'x' + Date.now().toString(36), nome: o, tipo: 'Manutenção' });
      if (!novos.length) { aviso('Escolha ao menos um serviço.', true); return false; }
      // id fixo por carro e serviço: repetir a gravação não duplica.
      for (const n of novos) await D.guardar('manut_item', { id: `${v}:${n.k}`, veiculo_id: v, ...n, ...(fab && r.uso ? M.deFabrica(n.k, r.uso === 'severo') : { km: null, meses: null, origem: null }), ult_km: null, ult_data: null });
      await pronto(novos.length === 1 ? 'Item adicionado' : `${novos.length} itens adicionados`);
    }));
  }
  function verItem(s) {
    const i = s.item;
    if (s.estado === 'sem_intervalo') return formItem(s);
    abrir(`<h2 data-guia="item-ver">${esc(i.nome)}</h2><p>${selo(s.estado)} ${esc(M.textoSituacao(s))}</p>
      <ul class="calc-contas">${[['Intervalo', [i.km ? km(i.km) : '', i.meses ? i.meses + (+i.meses === 1 ? ' mês' : ' meses') : ''].filter(Boolean).join(' ou ')], ['Origem', i.origem || 'não informada'],
      ['Última vez', s.ult ? [br(s.ult.data), s.ult.km ? km(s.ult.km) : ''].filter(Boolean).join(' · ') : 'sem registro'], ['Próxima', [s.limKm ? km(s.limKm) : '', br(s.limData)].filter(Boolean).join(' ou ')]].filter(([, t]) => t).map(([n, t]) => `<li><span>${n}</span><b>${esc(t)}</b></li>`).join('')}</ul>
      <div class="acoes"><button class="btn fantasma esq" id="x">Fechar</button><button class="btn" id="ed">Editar</button><button class="btn primario" id="ok">Feito</button></div>`, (d) => {
      $('#x', d).onclick = fechar; $('#ed', d).onclick = () => formItem(s); $('#ok', d).onclick = () => formFeito(i.veiculo_id, { itens: [i.k] });
    });
  }
  function formItem(s) {
    const i = s.item;
    abrir(`<form class="pilha" novalidate data-guia="item"><h2>${esc(i.nome)}</h2><p class="mudo">Vale o que chegar primeiro: km ou meses. Se o manual só traz um, deixe o outro vazio.</p>
      <div class="grade-2">${campo('A cada (km)', `<input name="km" inputmode="numeric" value="${i.km ?? ''}">`)}${campo('A cada (meses)', `<input name="meses" inputmode="numeric" value="${i.meses ?? ''}">`)}</div>
      ${campo('De onde veio esse intervalo', `<input name="origem" list="origens" maxlength="80" placeholder="ex.: manual, página 10-12" value="${esc(i.origem || '')}"><datalist id="origens"><option>Manual do carro, uso normal<option>Manual do carro, uso severo<option>Recomendação da oficina</datalist>`)}
      <div class="campo"><span class="fraco">Última vez que foi feito, se não estiver no histórico</span></div>
      <div class="grade-2">${campo('Data', `<input type="date" name="ult_data" value="${i.ult_data || ''}">`)}${campo('Km', `<input name="ult_km" inputmode="numeric" value="${i.ult_km ?? ''}">`)}</div>
      ${acoes(true)}</form>`, (d) => {
      aoSalvar(d, async (r) => {
        const n = { km: inteiro(r.km), meses: inteiro(r.meses), ult_km: inteiro(r.ult_km) };
        if (Object.values(n).some((q) => q != null && q <= 0)) { aviso('Use números maiores que zero.', true); return false; }
        if (r.ult_data > R.hojeLocal()) { aviso('A última vez não pode ser no futuro.', true); return false; }
        await D.guardar('manut_item', { ...i, ...n, origem: r.origem?.trim() || null, ult_data: r.ult_data || null });
        await pronto('Salvo');
      });
      $('#apagar', d).onclick = async () => {
        if (!await confirmar('Tirar do plano?', `${i.nome} deixa de ser acompanhado. O histórico continua.`, 'Tirar')) return;
        try { await D.tirar('manut_item', i.id); await pronto('Tirado do plano'); } catch (e) { aviso(e.message, true); }
      };
    });
  }

  // ---------- serviço feito ----------
  // op: { itens } já marcados, ou { h } um serviço do histórico para editar.
  function formFeito(v, op = {}) {
    const h = op.h, ex = h?.extra || {}, itens = deCarro(E.itensManut, v), marcados = new Set(op.itens || ex.itens || []);
    const r0 = dados(v).r, oficinas = [...new Set(E.despesas.filter((z) => M.TIPOS_SERVICO.includes(z.tipo)).map((z) => z.local).filter(Boolean))];
    let salvo = h ? { id: h.id } : null;  // se a segunda gravação falhar, tentar de novo altera a mesma despesa
    abrir(`<form class="pilha" novalidate data-guia="feito"><h2>${h ? 'Serviço' : 'Serviço feito'}</h2>
      ${h ? '' : `<div class="fotos"><label class="btn pequeno largo">${I.camera} Preencher pela nota da oficina<input type="file" accept="image/*,application/pdf" id="nota" hidden></label><div class="dica" id="dica-nota"></div></div>`}
      ${itens.length ? `<div class="campo"><span>O que foi feito</span><div class="chips">${itens.map((i) => `<label><input type="checkbox" name="i_${esc(i.k)}" ${marcados.has(i.k) ? 'checked' : ''}><span>${esc(i.nome)}</span></label>`).join('')}</div></div>` : ''}
      <div class="grade-2">${campo('Data', `<input type="date" name="data" required value="${h?.data || R.hojeLocal()}">`)}${campo('Km do carro', `<input name="km" inputmode="numeric" placeholder="${r0.hoje ? 'cerca de ' + r0.hoje.toLocaleString('pt-BR') : ''}" value="${h?.km ?? ''}">`)}</div>
      <div class="${h ? '' : 'grade-2'}">${campo(h && ex.total ? 'Valor desta parcela' : 'Valor total', `<input name="valor" inputmode="numeric" data-moeda placeholder="0,00" value="${h ? R.dec(h.valor, 2) : ''}">`)}
      ${h ? '' : campo('Parcelas', `<select name="n">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i ? i + 1 + 'x' : 'À vista'}</option>`).join('')}</select>`)}</div>
      ${campo('Oficina', `<input name="local" list="oficinas" maxlength="80" value="${esc(h?.local || '')}"><datalist id="oficinas">${oficinas.map((o) => `<option>${esc(o)}`).join('')}</datalist>`)}
      ${campo('Peças usadas', `<input name="pecas" maxlength="200" placeholder="ex.: óleo 5W30, filtro original" value="${esc(ex.pecas || '')}">`)}
      <div class="grade-2">${campo('Garantia até', `<input type="date" name="garantia" value="${ex.garantia_ate || ''}">`)}${campo('Tipo', `<select name="tipo"><option value="">Automático</option>${[...new Set([...M.TIPOS_SERVICO, ...(h ? [h.tipo] : [])])].map((t) => `<option ${h?.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>
      ${campo('Observações', `<input name="obs" maxlength="200" value="${esc(h?.descricao || '')}">`)}
      <div id="comps"></div>
      ${h ? '' : '<div class="fraco">Vira uma despesa. Se for parcelado, as outras parcelas entram em Contas do carro.</div>'}${acoes(!!h)}</form>`, (d) => {
      const comps = comprovantes($('#comps', d), h?.id), f = $('form', d);
      $('#nota', d)?.addEventListener('change', async (ev) => {
        const a = ev.target.files[0], dica = $('#dica-nota', d), rot = ev.target.closest('label'); ev.target.value = ''; if (!a) return;
        dica.textContent = 'Lendo a nota…'; rot.setAttribute('aria-disabled', 'true');
        await comps.poe(a);  // a nota já fica como comprovante
        try {
          const pdf = a.type === 'application/pdf';
          if (pdf && a.size > 4.4e6) throw new Error('O PDF é grande demais para ler. Ele fica como comprovante; preencha à mão.');
          const b64 = pdf ? await new Promise((ok, erro) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.onerror = () => erro(new Error('Não consegui abrir o PDF.')); l.readAsDataURL(a); }) : await preparaFoto(a);
          const l = await D.lerNotaOficina(b64, pdf ? a.type : 'image/jpeg'), poe = (n, t) => { if (t != null && t !== '') f[n].value = t; };
          if (/^\d{4}-\d{2}-\d{2}$/.test(l.data || '') && l.data <= R.hojeLocal()) poe('data', l.data);
          poe('km', l.odometro && Math.round(l.odometro)); poe('valor', l.valor != null ? R.dec(l.valor, 2) : null); poe('local', l.oficina); poe('pecas', l.pecas?.slice(0, 200)); poe('obs', l.descricao?.slice(0, 200));
          if (l.garantia_meses > 0) poe('garantia', M.somaMeses(f.data.value, Math.round(l.garantia_meses)));
          const fora = [];
          for (const k of l.servicos || []) { const c = f['i_' + k]; if (c) c.checked = true; else fora.push(M.servico(k)?.nome || k); }
          dica.textContent = ['Lido. Confira antes de salvar.', fora.length ? `Fora do seu plano: ${fora.join(', ')}.` : '', l.observacao].filter(Boolean).join(' ');
        } catch (e) { dica.textContent = e.message; }
        rot.removeAttribute('aria-disabled');
      });
      aoSalvar(d, async (r) => {
        const ks = itens.filter((i) => r['i_' + i.k]).map((i) => i.k), k0 = inteiro(r.km), total = R.num(r.valor) ?? 0, n = +r.n || 1;
        if (!r.data || r.data > R.hojeLocal()) { aviso('Informe a data em que foi feito.', true); return false; }
        if (!ks.length && !r.obs?.trim() && !r.tipo) { aviso('Diga o que foi feito.', true); return false; }
        if (k0 == null && ks.some((k) => itens.find((i) => i.k === k).km)) { aviso('Informe o km: ele define a próxima troca.', true); return false; }
        if (n > 1 && !(total > 0)) { aviso('Informe o valor para parcelar.', true); return false; }
        const cent = Math.round(total * 100), parc = Math.floor(cent / n) / 100, tipo = r.tipo || (ks.length ? itens.find((i) => i.k === ks[0]).tipo : h?.tipo || 'Manutenção');
        const reg = { veiculo_id: v, data: r.data, odometro: k0, tipo, valor: (cent - Math.round(parc * 100) * (n - 1)) / 100, local: r.local?.trim() || null, descricao: r.obs?.trim() || ks.map((k) => nomeItem(v, k)).join(', ') || null };
        if (!h) reg.tags = T.padrao(tipo);
        salvo = await D.salvar('despesas', { ...reg, ...(salvo ? { id: salvo.id } : {}) });
        const grupo = 'serv-' + salvo.id;
        if (n > 1) for (const [i, c] of M.parcelas({ veiculo_id: v, tipo: 'Oficina', tipo_despesa: tipo, descricao: reg.descricao, valor: parc, vencimento: M.somaMeses(r.data, 1), local: reg.local }, n, grupo, 2).entries()) await D.guardar('conta_carro', { id: `${grupo}-${i + 2}`, ...c });
        await D.guardar('manut_servico', { ...ex, id: salvo.id, veiculo_id: v, itens: ks, pecas: r.pecas?.trim() || null, garantia_ate: r.garantia || null, ...(n > 1 ? { total, parcelas: n } : {}) });
        const falha = await comps.salva(salvo.id);
        await pronto(falha || (h ? 'Alterado' : ks.length ? 'Feito. O próximo vencimento foi recalculado.' : 'Serviço salvo'), !!falha);
      });
      $('#apagar', d)?.addEventListener('click', async () => {
        const irmas = E.contas.filter((c) => c.grupo === 'serv-' + h.id && !c.pago_em);
        if (!await confirmar('Apagar serviço?', `A despesa também será apagada${irmas.length ? `, com ${irmas.length} ${irmas.length === 1 ? 'parcela' : 'parcelas'} a pagar` : ''}. Não dá para desfazer.`, 'Apagar')) return;
        try { await D.excluir('despesas', h.id); await tiraComprovantes(h.id); await D.tirar('manut_servico', h.id); for (const c of irmas) await D.tirar('conta_carro', c.id); await pronto('Apagado'); } catch (e) { aviso(e.message, true); }
      });
    });
  }
  function enviaMecanico(d) {
    const texto = M.textoMecanico(veiculoNome(d.v), d.r.hoje, d.plano);
    abrir(`<h2 data-guia="mecanico">Enviar ao mecânico</h2><textarea id="tx" rows="9" aria-label="Mensagem">${esc(texto)}</textarea>
      <div class="acoes"><button class="btn fantasma" id="x">Fechar</button><a class="btn primario" id="w" target="_blank" rel="noopener">Abrir o WhatsApp</a></div>`, (z) => {
      const poe = () => { $('#w', z).href = linkWhats('', $('#tx', z).value); }; $('#tx', z).oninput = poe; poe(); $('#x', z).onclick = fechar;
    });
  }

  // ---------- contas ----------
  function formConta(v, c = null) {
    abrir(`<form class="pilha" novalidate data-guia="conta"><h2>${c ? 'Editar conta' : 'Nova conta'}</h2>${campo('Tipo', chips('tipo', M.TIPOS_CONTA, c?.tipo || 'IPVA'))}
      ${campo('Descrição', `<input name="descricao" maxlength="80" placeholder="opcional" value="${esc(c?.descricao || '')}">`)}
      <div class="grade-2">${campo(c ? 'Valor' : 'Valor de cada parcela', `<input name="valor" inputmode="numeric" data-moeda required value="${c ? R.dec(c.valor, 2) : ''}">`)}${campo(c ? 'Vencimento' : '1º vencimento', `<input type="date" name="vencimento" required value="${c?.vencimento || ''}">`)}</div>
      ${c ? '' : campo('Parcelas', '<input name="n" inputmode="numeric" value="1">')}${acoes(!!c)}</form>`, (d) => {
      const grupo = 'g' + Date.now().toString(36);
      aoSalvar(d, async (r) => {
        const valor = R.num(r.valor), n = c ? 1 : inteiro(r.n) || 1;
        if (!(valor > 0) || !r.vencimento) { aviso('Informe o valor e o vencimento.', true); return false; }
        if (n < 1 || n > 72) { aviso('Use de 1 a 72 parcelas.', true); return false; }
        const base = { ...(c || {}), veiculo_id: v, tipo: r.tipo, descricao: r.descricao?.trim() || null, valor, vencimento: r.vencimento };
        if (c) await D.guardar('conta_carro', base);
        else for (const [i, p] of M.parcelas(base, n, grupo).entries()) await D.guardar('conta_carro', { id: `${grupo}-${i + 1}`, ...p });
        await pronto(n > 1 ? `${n} parcelas salvas` : 'Salvo');
      });
      $('#apagar', d)?.addEventListener('click', async () => {
        const resto = c.grupo ? E.contas.filter((z) => z.grupo === c.grupo && !z.pago_em && z.vencimento > c.vencimento) : [];
        if (!await confirmar('Apagar conta?', resto.length ? `Esta conta e as ${resto.length} parcelas seguintes, ainda a pagar, serão apagadas.` : 'A conta será apagada.', 'Apagar')) return;
        try { for (const z of [c, ...resto]) await D.tirar('conta_carro', z.id); await pronto('Apagado'); } catch (e) { aviso(e.message, true); }
      });
    });
  }
  function verConta(c) {
    const paga = !!c.pago_em, s = M.situacaoConta(c, R.hojeLocal());
    let desp = null;
    abrir(`<form class="pilha" novalidate data-guia="${c.pago_em ? 'conta-paga' : 'conta-ver'}"><h2>${esc(nomeConta(c))}</h2><p>${selo(s.estado)} ${esc(s.texto)} · ${O.reais(c.valor)}</p>
      ${paga ? '' : `<div class="grade-2">${campo('Pago em', `<input type="date" name="data" value="${R.hojeLocal()}">`)}${campo('Valor pago', `<input name="valor" inputmode="numeric" data-moeda value="${R.dec(c.valor, 2)}">`)}</div>
      <div class="fraco">Ao marcar como paga, a despesa entra no Histórico.</div>`}
      <div class="acoes"><button type="button" class="btn fantasma esq" id="cancelar">Fechar</button>${paga ? '<button class="btn primario">Desfazer pagamento</button>' : '<button type="button" class="btn" id="ed">Editar</button><button class="btn primario">Marcar como paga</button>'}</div></form>`, (d) => {
      $('#ed', d)?.addEventListener('click', () => formConta(c.veiculo_id, c));
      aoSalvar(d, async (r) => {
        if (paga) {
          if (E.despesas.some((z) => z.id === c.despesa_id)) { await D.excluir('despesas', c.despesa_id); await tiraComprovantes(c.despesa_id); }
          await D.guardar('conta_carro', { ...c, pago_em: null, despesa_id: null });
          return pronto('Pagamento desfeito');
        }
        const valor = R.num(r.valor);
        if (!r.data || r.data > R.hojeLocal() || valor == null) { aviso('Informe a data e o valor pagos.', true); return false; }
        const tipo = c.tipo_despesa || M.DESPESA_DA_CONTA[c.tipo] || 'Outro';
        desp = await D.salvar('despesas', { ...(desp ? { id: desp.id } : {}), veiculo_id: c.veiculo_id, data: r.data, tipo, valor, local: c.local || null, descricao: nomeConta(c), tags: T.padrao(tipo) });
        await D.guardar('conta_carro', { ...c, pago_em: r.data, valor, despesa_id: desp.id });
        await pronto('Conta paga e lançada nas despesas');
      });
    });
  }

  // ---------- ficha ----------
  function formFicha(v) {
    const f = E.fichas.find((z) => z.id === v) || {}; let foto = f.foto || null;
    abrir(`<form class="pilha" novalidate data-guia="ficha"><h2>Ficha do ${esc(veiculoNome(v))}</h2>
      <div class="ficha"><img id="f-img" alt="Foto do carro" ${foto ? `src="${esc(foto)}"` : 'hidden'}><label class="btn pequeno">${I.camera} Foto<input type="file" accept="image/*" id="f-foto" hidden></label><button type="button" class="btn pequeno fantasma" id="f-tira" ${foto ? '' : 'hidden'}>Tirar</button></div>
      ${campo('Versão', `<input name="versao" maxlength="60" placeholder="ex.: SL 1.6" value="${esc(f.versao || '')}">`)}
      ${campo('Câmbio', `<select name="cambio"><option value="">—</option>${['Manual', 'Automático', 'CVT', 'Automatizado'].map((c) => `<option ${c === f.cambio ? 'selected' : ''}>${c}</option>`).join('')}</select>`)}
      <div class="grade-2">${campo('Ano de fabricação', `<input name="ano_fab" inputmode="numeric" maxlength="4" value="${f.ano_fab ?? ''}">`)}${campo('Ano do modelo', `<input name="ano_modelo" inputmode="numeric" maxlength="4" value="${f.ano_modelo ?? ''}">`)}</div>
      <div class="grade-2">${campo('Data da compra', `<input type="date" name="data_compra" value="${f.data_compra || ''}">`)}${campo('Km na compra', `<input name="km_compra" inputmode="numeric" value="${f.km_compra ?? ''}">`)}</div>
      <p class="fraco">Nome, placa e motor ficam em Ajustes.</p>${acoes(false)}</form>`, (d) => {
      const pinta = () => { const i = $('#f-img', d); i.hidden = !foto; if (foto) i.src = foto; $('#f-tira', d).hidden = !foto; };
      $('#f-foto', d).onchange = async (e) => { const a = e.target.files[0]; e.target.value = ''; if (!a) return; try { foto = await preparaMiniatura(a); pinta(); } catch (z) { aviso(z.message, true); } };
      $('#f-tira', d).onclick = () => { foto = null; pinta(); };
      aoSalvar(d, async (r) => {
        const ano = (t) => { const n = inteiro(t); return n == null ? null : n; }, a = ano(r.ano_fab), m = ano(r.ano_modelo);
        if ([a, m].some((n) => n != null && (n < 1950 || n > new Date().getFullYear() + 1))) { aviso('Confira o ano.', true); return false; }
        await D.guardar('ficha_carro', { ...f, id: v, versao: r.versao?.trim() || null, cambio: r.cambio || null, ano_fab: a, ano_modelo: m, data_compra: r.data_compra || null, km_compra: inteiro(r.km_compra), foto });
        await pronto('Ficha salva');
      });
    });
  }

  // ---------- custo do ano ----------
  async function verCusto(v, bt) {
    bt.disabled = true;
    try {
      const p = C.lePainel(await D.carregarPainel()), nome = C.nomeNoPainel(veiculoNome(v), p.carros), j = C.juntaDados(p, E), hoje = R.hojeLocal(), ano = hoje.slice(0, 4);
      const meus = (l) => l.filter((z) => z.veiculo === nome);
      const custos = [...meus(j.abastecimentos).map((a) => ({ data: a.data, tipo: 'Combustível', valor: a.valor })), ...meus(j.despesas).map((z) => ({ data: z.data, tipo: z.categoria, valor: z.valor })), ...meus(j.pedagios).map((z) => ({ data: z.data, tipo: 'Pedágio', valor: z.valor }))];
      const contas = deCarro(E.contas, v), fixos = { ipva: j.gastos.ipva_anual, seguro: j.gastos.seguro_anual };
      const op = [[ano, `${ano}-01-01`, `${ano}-12-31`], ['Próximos 12 meses', M.somaDias(hoje, 1), M.somaDias(hoje, 365)]];
      const mostra = (i) => {
        const c = M.custoPeriodo(op[i][1], op[i][2], custos, contas, fixos, hoje), linha = (z) => `<li><span>${esc(z.nome)}${z.informado ? ' <small>(valor do painel)</small>' : ''}</span><b>${O.reais(z.total)}</b></li>`, total = (t, z) => `<div class="metrica"><div class="rotulo">${t}</div><div class="valor">${O.reais(z.total)}</div><div class="sub">${i ? 'projeção' : `${O.reais(z.gasto)} até hoje`}</div></div>`;
        const fora = c.linhas.filter((z) => !z.uso);
        return `<div class="grade-2">${total('Custo de uso', c.uso)}${total('Sai do bolso', c.bolso)}</div>
          <h3 style="margin-top:16px">Custo de uso</h3><ul class="calc-contas">${c.linhas.filter((z) => z.uso).map(linha).join('') || '<li><span>Nada lançado</span></li>'}</ul>
          ${fora.length ? `<h3 style="margin-top:12px">Só no bolso</h3><ul class="calc-contas">${fora.map(linha).join('')}</ul>` : ''}
          <p class="fraco">A projeção usa a média dos últimos ${Math.min(365, c.dias)} dias em combustível, manutenção, pedágio e lavagem, mais as contas a pagar. É uma estimativa.</p>`;
      };
      abrir(`<h2 data-guia="custo">Custo do ${esc(veiculoNome(v))}</h2>${chips('periodo', op.map((o) => o[0]), ano)}<div id="cc" style="margin-top:14px">${mostra(0)}</div><div class="acoes"><button class="btn fantasma" id="x">Fechar</button></div>`, (d) => {
        $('#x', d).onclick = fechar; d.querySelectorAll('[name=periodo]').forEach((q, i) => { q.onchange = () => { $('#cc', d).innerHTML = mostra(i); }; });
      });
    } catch (e) { console.error(e); aviso(e.message, true); }
    bt.disabled = false;
  }

  // ---------- relatório em PDF ----------
  function linhasRelatorio(d) {
    const f = d.ficha, ve = E.veiculos.find((z) => z.id === d.v), l = [], total = d.hist.reduce((s, h) => s + (R.num(h.extra?.total ?? h.valor) || 0), 0);
    l.push({ t: 'Histórico de manutenção', n: true, s: 18 }, { t: [ve.nome, f.versao, [f.ano_fab, f.ano_modelo].filter(Boolean).join('/'), f.cambio && 'câmbio ' + f.cambio].filter(Boolean).join(' · '), s: 11 });
    l.push({ t: [ve.placa && 'Placa ' + ve.placa, d.r.km && `${km(d.r.km)} em ${br(d.r.data)}`, f.data_compra && 'comprado em ' + br(f.data_compra) + (f.km_compra ? ` com ${km(f.km_compra)}` : '')].filter(Boolean).join(' · '), s: 10, cor: 0.35 });
    l.push({ t: `Emitido em ${br(d.hoje)}`, s: 10, cor: 0.35, dir: `${d.hist.length} ${d.hist.length === 1 ? 'serviço' : 'serviços'} · ${R.reais(total)}`, risco: true });
    for (const h of d.hist) {
      l.push({ t: `${br(h.data)}${h.km ? ' · ' + km(h.km) : ''}`, n: true, s: 11, antes: 12, junto: 40, dir: R.reais(h.extra?.total ?? h.valor) }, { t: nomeServico(h) });
      if (h.extra?.itens?.length && h.descricao && h.descricao !== nomeServico(h)) l.push({ t: h.descricao, cor: 0.35 });
      const m = [h.local && 'Oficina: ' + h.local, h.extra?.pecas && 'Peças: ' + h.extra.pecas, h.extra?.garantia_ate && 'Garantia até ' + br(h.extra.garantia_ate), temComp(h.id) ? 'Com comprovante guardado' : 'Sem comprovante'].filter(Boolean); if (m.length) l.push({ t: m.join(' · '), cor: 0.35 });
    }
    l.push({ t: 'Relatório feito com os registros do proprietário no dryver. Não é laudo técnico nem certifica as condições mecânicas do veículo.', s: 8, cor: 0.45, antes: 24 });
    return l;
  }
  async function pdfHistorico(d) {
    const nome = `manutencao-${veiculoNome(d.v).normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()}-${d.hoje}.pdf`, arq = new File([criaPdf(linhasRelatorio(d), 'Histórico de manutenção')], nome, { type: 'application/pdf' });
    // No celular abre a folha de compartilhar; no computador, baixa.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arq] })) { try { await navigator.share({ files: [arq] }); } catch (e) { if (e.name !== 'AbortError') aviso('Não consegui compartilhar o PDF.', true); } return; }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(arq), download: nome }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  return { tela, resumoInicio };
}
