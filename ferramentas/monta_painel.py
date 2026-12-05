"""Monta painel/index.html a partir do HTML do painel antigo (claude.ai).
Uso: python3 ferramentas/monta_painel.py <pagina_antiga.html>
Depois da migração, edite painel/conteudo.html direto e rode sem argumento para remontar."""
import sys, pathlib, re
raiz = pathlib.Path(__file__).resolve().parent.parent
cont = raiz / 'painel' / 'conteudo.html'
if len(sys.argv) > 1:
    h = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
    h = re.sub(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>\n?', '', h)
    h = re.sub(r'<meta name="dash-[^>]*>\n?', '', h)
    h = h.replace('/_blob/39fe1fe84fd1819d2c2ba98af055f743', '../assets/marca.png')
    h = h.replace('/_blob/5bc6598a6e95738a9b055cd80d76a0cf', '../assets/wordmark.png')
    assert '/_blob/' not in h, re.findall(r'/_blob/\w+', h)
    cont.write_text(h, encoding='utf-8')
corpo = cont.read_text(encoding='utf-8')
base = (raiz / 'painel' / 'base.html').read_text(encoding='utf-8')
(raiz / 'painel' / 'index.html').write_text(base.replace('<!--CONTEUDO-->', corpo), encoding='utf-8')
print('ok', len(corpo))
