// Junta tudo num arquivo só (supabase/functions/avisos/index.ts), porque o editor do Supabase recebe um arquivo colado.
// Rodar depois de mexer em js/manutencao.js ou em ferramentas/avisos/: node ferramentas/monta_avisos.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const le = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const solto = (t) => t.replace(/^import .*\n/gm, '').replace(/^export /gm, '');
const regras = le('js/regras.js');
const fn = (nome) => { const i = regras.indexOf(`export const ${nome} = `), f = regras.indexOf(nome === 'num' ? '\n};' : ';\n', i); return regras.slice(i, f + (nome === 'num' ? 3 : 1)).replace('export ', ''); };
export const monta = () => `// @ts-nocheck
// Edge Function "avisos": manda notificações do dryver para o celular (web push).
// GERADO por ferramentas/monta_avisos.mjs. Não edite aqui: mude js/manutencao.js ou ferramentas/avisos/ e gere de novo.
// Publicar com "Verify JWT" DESLIGADO: a própria função confere o login do site e o segredo do agendamento. Não precisa de segredos.
import { createClient } from "npm:@supabase/supabase-js@2";

${fn('num')}
${fn('reais')}
${solto(le('js/manutencao.js'))}
${solto(le('ferramentas/avisos/push.js'))}
${le('ferramentas/avisos/principal.ts')}`;
if (process.argv[1]?.endsWith('monta_avisos.mjs')) writeFileSync(new URL('../supabase/functions/avisos/index.ts', import.meta.url), monta());
