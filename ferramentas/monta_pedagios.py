"""Gera js/pedagios.js: praças e pórticos de São Paulo com posição, sentido e tarifa de carro.

Uso: python3 ferramentas/monta_pedagios.py pontos.json   (lista de {lat, lng, dir, preco, nome, data, op})
Os pontos vêm do OpenStreetMap (barrier=toll_booth e highway=toll_gantry, estado de São Paulo).
As tarifas oficiais de 2026 estão em TARIFAS; o resto usa o valor do mapa, corrigido pelo reajuste quando é antigo.
Para atualizar no próximo reajuste: mude TARIFAS e REAJUSTE, e rode de novo.
"""
import json, re, sys

REAJUSTE = 1.0472          # ARTESP, 01/07/2026
EM = '2026-12-21'          # data da conferência
# (nome no mapa, operadora ou '', tarifa). Vale a primeira linha que casar.
TARIFAS = [
    # AutoBAn, 01/07/2026
    (r'Perus \(', 'AutoBAn', 14.5), (r'Caieiras|Campo Limpo', 'AutoBAn', 14.5), (r'^Itupeva \(|^Valinhos', 'AutoBAn', 14.3),
    (r'Nova Odessa|^Sumaré \(', 'AutoBAn', 12.8), (r'^Limeira', 'AutoBAn', 9.7),
    # Colinas, 01/07/2026
    (r'^Indaiatuba', '', 20.3), (r'^Boituva', '', 14.5), (r'^Itupeva - ', 'Colinas', 11.1), (r'^Porto Feliz', '', 11.5),
    (r'^Rio Claro', 'Colinas', 9.2), (r'^Rio das Pedras', 'Colinas', 14.9),
    # Rota das Bandeiras, 01/07/2026
    (r'^Louveira', '', 4.1), (r'^Atibaia', '', 11.1), (r'^Itatiba', '', 16.1), (r'^Paulínia A', '', 12.6), (r'^Paulínia B', '', 17.5),
    (r'^Engenheiro Coelho', 'Rota', 9.6),
    # Rodovias do Tietê, 01/07/2026
    (r'^Monte Mor', '', 10.6), (r'^Rafard', '', 7.5), (r'^Salto - ', '', 5.2), (r'^Rio das Pedras', 'Tiet|do Ti', 11.5),
    # Intervias, 01/07/2026
    (r'^Mogi Mirim', '', 11.7), (r'^Engenheiro Coelho', 'Intervias', 13.3), (r'^Iracemápolis', '', 9.1), (r'^Araras', '', 10.4),
    (r'^Rio Claro', 'Intervias', 5.3), (r'^Santa Cruz das Palmeiras', '', 9.5), (r'^Descalvado', '', 9.8), (r'^Leme|^Pirassununga', '', 11.8),
    # Rota Mogiana (antiga Renovias), 01/07/2026
    (r'^Jaguariuna', '', 8.8), (r'^Estiva Gerbi', '', 7.8), (r'^Casa Branca', '', 8.15), (r'^Mococa', '', 8.1), (r'^Espírito Santo do Pinhal', '', 10.45),
    (r'^Águas da Prata', '', 4.6), (r'^Aguaí', '', 6.3), (r'^São João da Boa Vista', '', 7.4), (r'^Itobi', '', 10.75),
    # SPVias, 01/07/2026
    (r'^Quadra|^Itatinga', '', 20.4), (r'^Iaras', '', 13.9), (r'^Tatui', '', 16.7), (r'^Gramadão', '', 15.0), (r'^Avaré', '', 11.4),
    (r'^Buri', '', 16.2), (r'^Itararé', '', 10.5), (r'^Alambari', '', 12.8),
    # Castello e Raposo, 30/03/2026
    (r'^Itu$', 'Sorocabana', 13.2), (r'^Sentido Sorocaba', '', 7.5), (r'^São Roque', '', 5.3), (r'^Sorocaba$', '', 5.18), (r'^Araçoiaba', '', 4.43),
    # Grande São Paulo e litoral, 01/07/2026
    (r'.', r'Rodo[Aa]nel O|RodoAnel', 3.65), (r'^Itaquaquecetuba - [12]', 'Ecopistas', 6.1), (r'^Guararema|^São José dos Campos', 'Ecopistas', 5.7), (r'^Caçapava', '', 5.8),
    (r'^São Vicente', '', 11.4), (r'^Santos sentido', '', 19.2), (r'^Paraibuna', '', 13.0), (r'^Jambeiro', '', 6.1), (r'^Caraguatatuba', '', 5.9),
    # Dutra, 01/09/2026
    (r'^Guararema|^Arujá', 'RioSP', 4.6), (r'^Mairiporã', '', 3.2), (r'^Jacareí', '', 8.2), (r'^Moreira César', '', 17.1),
]
# Anchieta-Imigrantes: desde 01/12/2026 cobra nos dois sentidos, em pórticos (metade em cada um).
FORA = r'^Piratininga$|^Riacho Grande|^Balsa|Ambiental'
FORA_OP = r'DERSA|GUAR$'
EXTRA = json.load(open(__file__.replace('monta_pedagios.py', 'pedagios_extra.json')))


def dec(v):
    return round(round(v * 10) / 10, 2)


def tarifa(p):
    for nome, op, v in TARIFAS:
        if re.search(nome, p['nome']) and (not op or re.search(op, p['op'])):
            return v, 0
    v = float(p['preco'])
    if p['nome'].startswith('Arujá - P10'):  # SPMar: o ponto antigo do mapa tem preço de anos atrás
        return dec(4.1 * REAJUSTE), 1
    if p['data'] >= '25-12':   # conferida no mapa em 2026, depois do reajuste anual dessas concessões
        return v, 0
    return dec(v * REAJUSTE), 1


pontos = json.load(open(sys.argv[1]))
saida = []
for p in pontos:
    if not p['preco'] or float(p['preco']) <= 0 or not p['dir'] or re.search(FORA, p['nome']) or re.search(FORA_OP, p['op']):
        continue
    v, est = tarifa(p)
    nome = re.sub(r'\s*(\(sentido.*\)|- ?\d+$|[- ]\d$|- P\d+.*$|- Entrevias$|- [Ss]entido.*$|[Ss]entido Capital)', '', p['nome']).strip() or p['op'] or 'Pedágio'
    nome = {'Sentido Sorocaba/Interior': 'Sorocaba (SP-075)', 'Sorocaba': 'Alumínio'}.get(nome, nome)
    nome = re.sub(r'^Tatui.*', 'Tatuí', re.sub(r'^P\d+ - |^Praça \d+ / ', '', nome))
    nome = re.sub(r' (Interna|Externa|externa)( Sul| Norte)?$| \((externa|interna)\)$', '', nome)
    if re.match(r'(Arteris|Ecovias|Departamento|Entrevias|Prefeitura|Pedágio)', nome):
        nome = 'Pedágio'
    nome = nome.replace('Vicinal Graciano da Ressurreição Affonso -', 'Vicinal Graciano Affonso').replace('Jaguariuna', 'Jaguariúna')
    # Pista expressa da Dutra em Guarulhos: o valor varia com o trecho; o mapa traz o de cada pórtico.
    if p['g'] and 'RioSP' in p['op'] and p['lng'] < -46.4:
        nome, est = 'Dutra, pista expressa', 1
    # No mapa, "direction" é para onde a cabine olha: o carro passa no sentido contrário.
    rumos = sorted({(int(float(d)) + 180) % 360 for d in p['dir'].split(';')})
    # Nas praças de rodovia há pistas automáticas ao lado das cabines, sem ponto no mapa: aceita a rota até 40 m.
    # Em alças e pistas paralelas (Rodoanel, bloqueios, Osasco e Barueri) só vale passar em cima do ponto.
    alca = p['g'] or re.search(r"Rodo[Aa]nel|SPMar|Ecovias$", p['op']) or nome in ('Osasco', 'Barueri', 'Pedágio')
    folga = 70 if nome == 'Itapevi' else 40 if nome == 'Arujá' and 'RioSP' in p['op'] else 0 if alca else 40
    saida.append([p['lat'], p['lng'], rumos, v, nome, est] + ([folga] if folga else []))
saida += EXTRA
linhas = ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in sorted(saida, key=lambda x: (x[4], x[0])))
open('js/pedagios.js', 'w').write(f'''// Gerado por ferramentas/monta_pedagios.py. Não edite à mão.
// Posições: © colaboradores do OpenStreetMap (ODbL). Tarifas de carro sem desconto de tag.
export const PEDAGIOS_EM = '{EM}';
// [lat, lng, rumos de quem paga (graus), tarifa, nome, 1 = tarifa estimada pelo reajuste, folga em metros (opcional)]
export const PEDAGIOS = [
{linhas}
];
''')
print(len(saida), 'pontos;', sum(x[5] for x in saida), 'estimados')
