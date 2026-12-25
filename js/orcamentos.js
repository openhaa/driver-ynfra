// Orçamentos guardados do Tarifômetro: texto para o cliente, link do WhatsApp e comparação do orçado com o real.
import { reais, num, kmRodados } from './regras.js';

export const FORMAS = [['avista', 'Pix ou dinheiro'], ['debito', 'Débito'], ['credito', 'Crédito à vista'], ['parcelado', 'Crédito parcelado']];
const dia = (iso) => new Date(iso + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });

// o = { cliente, data, hora, origem, destinos, idavolta, preco, forma, parcelas, pedagio, ... }
export function textoOrcamento(o) {
  const traj = [o.origem, ...(o.destinos || [])].filter(Boolean).join(' → ');
  const pag = (FORMAS.find(([k]) => k === o.forma) || FORMAS[0])[1].toLowerCase() + (o.forma === 'parcelado' ? ` em ${o.parcelas}x` : '');
  return ['Orçamento da corrida', traj && traj + (o.idavolta ? ' (ida e volta)' : ''), `${dia(o.data)} às ${o.hora || '—'}`,
    `Valor: ${reais(o.preco)} (${pag})${Number(o.pedagio) ? ', pedágio incluído' : ''}`].filter(Boolean).join('\n');
}

// Só números, com o 55 do Brasil. '' = sem telefone; null = número que não serve.
export function telefoneBR(t) {
  const d = String(t || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!d) return '';
  if (d.length === 10 || d.length === 11) return '55' + d;
  return /^55\d{10,11}$/.test(d) ? d : null;
}
// Sem telefone, o WhatsApp abre a lista de conversas para a pessoa escolher.
export const linkWhats = (telefone, texto) => `https://wa.me/${telefoneBR(telefone) || ''}?text=${encodeURIComponent(texto)}`;

// O orçamento prevê a direção e a espera; a corrida vai do início ao fim, com tudo.
export const minPrevisto = (o) => Math.round((num(o.minutos) || 0) + (num(o.espera) || 0));

// Só compara o que foi medido: hodômetro ou horário informados. O que ficou igual à previsão, sem ninguém digitar, não conta.
export function compara(o, c) {
  const lado = (prev, real, mediu) => (prev > 0 && real > 0 && (mediu || Math.abs(real - prev) >= 0.05) ? { previsto: prev, real, dif: real / prev - 1 } : null);
  return {
    km: lado(num(o.km), num(c.km), o.mediu?.km || kmRodados(c.km_inicio, c.km_fim) != null),
    min: lado(minPrevisto(o), num(c.minutos), o.mediu?.min),
  };
}
// Diferença média, pesada pelo tamanho das corridas. null quando nada foi medido.
export function resumoReal(comparacoes) {
  const junta = (k) => {
    const l = comparacoes.map((x) => x[k]).filter(Boolean), s = (q) => l.reduce((t, x) => t + x[q], 0);
    return l.length ? { n: l.length, dif: s('real') / s('previsto') - 1 } : null;
  };
  return { km: junta('km'), min: junta('min') };
}
export const pct = (x) => { const n = Math.round(x * 100); return n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}%` : 'igual'; };
