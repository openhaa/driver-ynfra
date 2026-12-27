// Gera um PDF simples (texto e linhas, A4) sem biblioteca. Funciona no iPhone, onde o site instalado não imprime direito.
// linhas: [{ t: texto, n: negrito, s: tamanho, cor: cinza 0 a 1, antes: espaço antes, dir: texto alinhado à direita, risco: linha abaixo }]
const LARG = 595, ALT = 842, MARGEM = 48;
// Windows-1252: letras do português e a pontuação que o site usa.
const EXTRA = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '−': 45 };
const byte = (c) => { const n = c.codePointAt(0); return EXTRA[c] ?? (n < 256 && !(n > 126 && n < 160) ? n : 63); };
const texto = (t) => [...String(t)].map((c) => String.fromCharCode(byte(c))).join('');
const escapa = (t) => texto(t).replace(/[\\()]/g, '\\$&').replace(/[\r\n]+/g, ' ');
// Larguras da Helvetica (milésimos) do espaço ao til; as acentuadas usam a letra base.
const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
export const largura = (t, s, n = false) => [...String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')].reduce((x, c) => x + (W[c.charCodeAt(0) - 32] ?? 556), 0) * s / 1000 * (n ? 1.07 : 1);
export function quebra(t, s, max, n = false) {
  const out = []; let l = '';
  for (let p of String(t).split(/\s+/).filter(Boolean)) {
    while (largura(p, s, n) > max) { let k = p.length; while (k > 1 && largura(p.slice(0, k), s, n) > max) k--; if (l) { out.push(l); l = ''; } out.push(p.slice(0, k)); p = p.slice(k); }
    if (!p) continue;
    const j = l ? l + ' ' + p : p;
    if (largura(j, s, n) > max) { out.push(l); l = p; } else l = j;
  }
  if (l || !out.length) out.push(l);
  return out;
}
export function criaPdf(linhas, titulo = '') {
  const paginas = [[]]; let y = ALT - MARGEM;
  for (const l of linhas) {
    const s = l.s || 10, alto = s * 1.45, dirL = l.dir ? largura(l.dir, s, l.n) + 12 : 0, partes = quebra(l.t || '', s, LARG - 2 * MARGEM - dirL, l.n);
    y -= l.antes || 0;
    // Um título não fica sozinho no fim da página.
    if (y - alto * partes.length - (l.junto || 0) < MARGEM + 20) { paginas.push([]); y = ALT - MARGEM; }
    partes.forEach((p, i) => {
      if (y - alto < MARGEM + 20) { paginas.push([]); y = ALT - MARGEM; }
      y -= alto;
      const f = l.n ? 'F2' : 'F1', cor = (l.cor ?? 0.1).toFixed(2), pg = paginas.at(-1);
      pg.push(`BT ${cor} g /${f} ${s} Tf ${MARGEM} ${y.toFixed(1)} Td (${escapa(p)}) Tj ET`);
      if (l.dir && !i) pg.push(`BT ${cor} g /${f} ${s} Tf ${(LARG - MARGEM - largura(l.dir, s, l.n)).toFixed(1)} ${y.toFixed(1)} Td (${escapa(l.dir)}) Tj ET`);
    });
    if (l.risco) { y -= 5; paginas.at(-1).push(`0.8 G 0.6 w ${MARGEM} ${y.toFixed(1)} m ${LARG - MARGEM} ${y.toFixed(1)} l S`); }
  }
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', `<< /Title (${escapa(titulo)}) /Producer (dryver) >>`];
  const kids = [];
  paginas.forEach((p, i) => {
    const rod = `Página ${i + 1} de ${paginas.length}`, corpo = [...p, `BT 0.5 g /F1 8 Tf ${(LARG - MARGEM - largura(rod, 8)).toFixed(1)} 30 Td (${escapa(rod)}) Tj ET`].join('\n');
    objs.push(`<< /Length ${corpo.length} >>\nstream\n${corpo}\nendstream`);
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARG} ${ALT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${objs.length} 0 R >>`);
    kids.push(`${objs.length} 0 R`);
  });
  objs[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;
  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const pos = [];
  objs.forEach((o, i) => { pos.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(pdf, (c) => c.charCodeAt(0));
}
