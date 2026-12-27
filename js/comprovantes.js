// Comprovantes de uma despesa: fotos e PDFs guardados no Supabase (pasta privada).
import * as D from './dados.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX = 10 * 1024 * 1024;
// caixa: onde o campo aparece. op: { despesaId, lista, preparaArquivo, abrir2, fechar2, confirmar, aviso, icone }.
// Os arquivos novos só sobem em salva(), depois que a despesa existe.
export function campoComprovantes(caixa, op) {
  const novos = [], tirar = [];
  const atuais = () => op.lista().filter((c) => c.despesa_id === op.despesaId && !tirar.includes(c.id));
  const pinta = () => {
    const linha = (nome, i, tipo) => `<li><button type="button" class="btn pequeno fantasma nome" ${tipo === 'a' ? `data-ver="${i}"` : 'disabled'}>${esc(nome)}</button><button type="button" class="btn pequeno fantasma" data-tira="${tipo}${i}" aria-label="Tirar ${esc(nome)}">✕</button></li>`;
    caixa.className = 'campo comprovantes';
    caixa.innerHTML = `<span>Comprovantes</span><ul>${atuais().map((c, i) => linha(c.nome, i, 'a')).join('')}${novos.map((n, i) => linha(n.nome, i, 'n')).join('')}</ul>
      <label class="btn pequeno">${op.icone} Foto ou PDF<input type="file" accept="image/*,application/pdf" multiple hidden></label>`;
    caixa.querySelector('input').onchange = async (e) => { const l = [...e.target.files]; e.target.value = ''; for (const a of l) await poe(a); };
    caixa.querySelectorAll('[data-ver]').forEach((b) => { b.onclick = () => ver(atuais()[+b.dataset.ver]); });
    caixa.querySelectorAll('[data-tira]').forEach((b) => { b.onclick = () => { const i = +b.dataset.tira.slice(1); if (b.dataset.tira[0] === 'n') novos.splice(i, 1); else tirar.push(atuais()[i].id); pinta(); }; });
  };
  async function poe(a) {
    try {
      const pdf = a.type === 'application/pdf', blob = pdf ? a : await op.preparaArquivo(a);
      if (blob.size > MAX) throw new Error(`${a.name} passa de 10 MB.`);
      novos.push({ nome: (a.name || 'foto').replace(/\.[^.]+$/, '').slice(0, 60) + (pdf ? '.pdf' : '.jpg'), blob }); pinta();
    } catch (e) { op.aviso(e.message, true); }
  }
  async function ver(c) {
    try {
      const url = await D.linkComprovante(c);
      op.abrir2(`<h2>${esc(c.nome)}</h2>${c.tipo === 'application/pdf' ? '' : `<img class="comp-img" src="${esc(url)}" alt="${esc(c.nome)}">`}
        <div class="acoes"><button type="button" class="btn fantasma" id="x2">Fechar</button><a class="btn primario" href="${esc(url)}" target="_blank" rel="noopener">Abrir</a></div>`, (d) => { d.querySelector('#x2').onclick = op.fechar2; });
    } catch (e) { op.aviso(e.message, true); }
  }
  pinta();
  return {
    poe,
    // Devolve o texto do problema, ou null. A despesa já foi salva: a falha aqui não a desfaz.
    async salva(despesaId) {
      try {
        for (const id of tirar) await D.tirarComprovante(op.lista().find((c) => c.id === id));
        while (novos.length) { await D.guardarComprovante(despesaId, novos[0]); novos.shift(); }
        return null;
      } catch (e) { return `Salvo, mas o comprovante não foi guardado: ${e.message}`; }
    },
  };
}
