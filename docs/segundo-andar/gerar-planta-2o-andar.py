# Gera planta-2o-andar-v0.{json,svg,png} (recepção e circulação do 2º andar).
# Uso: python3 docs/segundo-andar/gerar-planta-2o-andar.py docs/segundo-andar
#
# Coordenadas = as do jogo e das outras plantas (Hall, 1º e 3º andar), em metros:
#   x: da ponta do café (0) à ponta do palco (44)   ·   z: da fachada principal (0) para o núcleo
# O núcleo (escadas, elevador, nicho dos banheiros) vem do PDF do ático e se repete em todos os pavimentos; no 2º andar a
# sequência foi conferida nas fotos S01–S14 e no vídeo (volta de ~180° a partir da porta do elevador).
# Classificação: confirmado (PDF + foto, ou duas fotos coerentes) · estimado (uma foto, medida deduzida) · desconhecido.
# PRIVACIDADE: só a recepção e a circulação autorizadas. As salas aparecem como "privado" (sem interior).
import json, os, shutil, subprocess, sys

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
NOME = 'planta-2o-andar-v0'
C, E, D = 'confirmado', 'estimado', 'desconhecido'

P = {
  'versao': 'v0.1 (07/12/2026) · fotos S01–S14 + vídeo de 45,7 s (1350 quadros) + núcleo do PDF do ático',
  'pavimento': '2º andar do Polo Inovale: recepção diante do elevador e corredor dos banheiros',
  'eixos': 'x: ponta do café (0) → ponta do palco (44); z: fachada principal (0) → núcleo. Metros. Mesmo sistema do Hall e do 3º andar.',
  'conversao_jogo': 'ambiente segundo-andar = planta − (9,85; 9,9)',
  'cota_piso_estimada': {'valor': 8.4, 'status': E, 'base': '2 × 4,2 m (o 1º andar está a +4,2 m no jogo); não medida'},
  'pe_direito_forro': {'valor': 2.7, 'status': E, 'base': 'forro modular; porta do elevador (2,2 m) e marcos de 2,25 m nas fotos'},
  'restricao': 'Só recepção e circulação autorizadas. Salas privadas: sem interior, portas trancadas, vidros jateados, fora da navegação e da câmera.',
  'fontes': {
    'fotos': 'referencia/fotos-segundo-andar/numeradas/S01–S14.jpeg (14 fotos de 01/12/2026, fora do Git)',
    'video': 'referencia/fotos-segundo-andar/video.mp4 (848×478, ~29,5 qps, 45,67 s; quadros em frames/todos/, folhas de contato em frames/folhas/)',
    'pdf_nucleo': 'planta do ático (2019): núcleo x 9,85–26,17, frente em z 14,5 — ver docs/terceiro-andar/gerar-planta-3o-andar.py',
  },
  'area_publica': {'recepcao': {'r': [9.85, 9.9, 15.0, 14.5], 'status': E}, 'corredor': {'r': [15.0, 12.6, 26.17, 14.5], 'status': E},
                   'nicho_banheiros': {'r': [19.4, 14.5, 21.2, 16.5], 'status': E, 'nota': 'largura do PDF; fundo de 2,0 m estimado'}},
  'nucleo': [
    ('veneziana dupla "acesso restrito" (placa laranja)', 10.15, 11.6, C, 'S08, S12, S13'),
    ('extintor', 11.82, 11.82, E, 'S08, S13'),
    ('escada de emergência (porta trancada, bonecos laranja, SAÍDA)', 12.02, 12.96, C, 'S08, S13, vídeo'),
    ('placa verde de coleta seletiva + 2 lixeiras de pedal', 12.92, 13.72, C, 'S01, S04, S08'),
    ('elevador "A INOVAÇÃO ABRE PORTAS" + faixa tátil', 13.75, 14.85, C, 'S01, S04, S08, vídeo'),
    ('porta-guarda-chuva, tubo preto, álcool em gel, "não use o elevador", tampa branca', 15.08, 16.4, C, 'S01, S06'),
    ('nicho dos banheiros (placa-bandeira Masculino/Feminino/Cadeirante/Copa)', 19.4, 21.2, C, 'S02, S03'),
    ('hidrante + extintor, tubos vermelhos', 21.92, 22.5, C, 'S02, S03'),
    ('veneziana dupla', 22.83, 24.2, C, 'S02'),
    ('escada de emergência (porta trancada)', 24.7, 25.7, C, 'S02'),
  ],
  'frentes': [
    {'nome': 'escritório aberto (lado oeste): 2 vidros, pilar lilás, porta "Marketing", 2 vidros', 'eixo': 'x 9,85', 'de': 14.5, 'ate': 9.9, 'status': E, 'fotos': 'S07, S12, S13', 'privacidade': 'jateado inteiro; interior não modelado'},
    {'nome': 'sala 204 · Pronnus Tecnologia (porta de vidro, placa 204)', 'eixo': 'z 9,9', 'de': 10.02, 'ate': 10.92, 'status': C, 'fotos': 'S05, S14', 'privacidade': 'só a parede da marca logo atrás do vidro'},
    {'nome': '3 vidros jateados cinza + banner SANCON', 'eixo': 'z 9,9', 'de': 10.92, 'ate': 12.72, 'status': E, 'fotos': 'S05'},
    {'nome': 'sala Safira (painel jateado com o nome + porta branca)', 'eixo': 'z 9,9', 'de': 12.75, 'ate': 14.05, 'status': E, 'fotos': 'S05, S09', 'privacidade': 'porta fechada; o interior aparece aberto em S09 e NÃO é modelado'},
    {'nome': 'SANCON: frente de vidro com película, porta de vidro, 2 poltronas azuis, tapete', 'eixo': 'x 15,0', 'de': 9.9, 'ate': 12.6, 'status': E, 'fotos': 'S05, S06, S08'},
    {'nome': 'SANCON: vidro voltado para o corredor', 'eixo': 'z 12,6', 'de': 15.0, 'ate': 18.3, 'status': E, 'fotos': 'S01, S03, S06'},
    {'nome': 'parede cinza do corredor', 'eixo': 'z 12,6', 'de': 18.3, 'ate': 26.17, 'status': E, 'fotos': 'S02, S03'},
    {'nome': 'fim do corredor: porta branca com leitor de cartão, bandeira e lateral jateadas', 'eixo': 'x 26,17', 'de': 12.75, 'ate': 14.3, 'status': C, 'fotos': 'S02'},
  ],
  'privado': [
    {'nome': 'SANCON (área interna)', 'r': [15.0, 9.9, 26.17, 12.6], 'status': E, 'no_jogo': 'só o hall vazio x 15,0–18,3; e a parede da marca (vistos pelo vidro)'},
    {'nome': 'escritório aberto (Marketing e outros)', 'r': [2.0, 9.9, 9.85, 14.5], 'status': D, 'no_jogo': 'nada; vidro jateado com parede neutra atrás'},
    {'nome': 'sala 204 · Pronnus', 'r': [9.9, 6.0, 12.0, 9.9], 'status': D, 'no_jogo': 'só a parede da marca; a 0,2 m da porta'},
    {'nome': 'sala Safira', 'r': [12.0, 6.0, 15.0, 9.9], 'status': D, 'no_jogo': 'nada'},
  ],
  'pilares': [{'x': 10.03, 'z': 11.96, 'd': 0.6, 'cor': 'lilás', 'status': C, 'fotos': 'S12, S13'},
              {'x': 18.04, 'z': 11.96, 'status': E, 'nota': 'malha do PDF; dentro da SANCON, não mostrado'},
              {'x': 26.02, 'z': 11.96, 'status': E, 'nota': 'malha do PDF; dentro da SANCON, não mostrado'}],
  'video': {'origem': 'saída do elevador, x ≈ 13,3–14,3, z ≈ 13,4', 'giro': 'horário, ~174° em 41 s: de frente para −x (venezianas, escada, pilar lilás) → −z (204, banner, Safira, poltronas, SANCON) → +x (corredor), terminando no elevador',
            'guinada_estimada': [[0, 0], [14.3, 45], [28.6, 90], [41.0, 174]], 'metodo': 'ORB + homografia entre quadros, FOV horizontal assumido de 75°'},
  'excluido': ['decoração de Natal', 'selo de certificação do banner', 'textos pequenos ilegíveis', 'tudo o que está dentro das salas (mobiliário, equipamentos, telas, avisos, documentos e pessoas)'],
  'nao_usar_como_fato': ['larguras dos módulos de vidro da frente sul', 'x 15,0 da frente da SANCON e x 18,3 da parede da marca', 'fundo de 2,0 m do nicho', 'cota +8,4 m e pé-direito 2,7 m', 'o que existe atrás das duas portas oeste do nicho'],
}
json.dump(P, open(f'{OUT}/{NOME}.json', 'w'), ensure_ascii=False, indent=2)

# ---------------- SVG ----------------
K = 60; X0, Z0, X1, Z1 = 6.4, 5.6, 27.4, 17.3
OX, OY = 40, 70
W = int((X1 - X0) * K + OX * 2 + 420); H = int((Z1 - Z0) * K + OY + 150)
def X(x): return round(OX + (x - X0) * K, 1)
def Y(z): return round(OY + (z - Z0) * K, 1)
s = []; a = s.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Figtree, Arial, sans-serif">')
a('<defs><pattern id="hach" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#eef0f3"/><line x1="0" y1="0" x2="0" y2="10" stroke="#b9c0c8" stroke-width="3"/></pattern>'
  '<marker id="seta" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#c2410c"/></marker></defs>')
a(f'<rect width="{W}" height="{H}" fill="#fbfcfd"/>')
a(f'<text x="{OX}" y="32" font-size="20" font-weight="800" fill="#0c2c4a">2º andar · recepção e circulação — planta reconstruída v0 (07/12/2026)</text>')
a(f'<text x="{OX}" y="54" font-size="12" fill="#5c6b78">Fotos S01–S14 + vídeo (1350 quadros) + núcleo do PDF. Coordenadas da planta do prédio (m). Só a área autorizada; salas privadas sem interior.</text>')
for pv in P['privado']:
    x0, z0, x1, z1 = pv['r']; x0 = max(x0, X0); z0 = max(z0, Z0)
    a(f'<rect x="{X(x0)}" y="{Y(z0)}" width="{(x1-x0)*K}" height="{(z1-z0)*K}" fill="url(#hach)" stroke="#8a95a1" stroke-width="1.2" stroke-dasharray="5 4"/>')
    cxl, czl = ((x0+x1)/2 + (2.6 if 'SANCON' in pv['nome'] else 0)), ((z0+z1)/2 - (0.5 if 'SANCON' in pv['nome'] else 0))
    a(f'<text x="{X(cxl)}" y="{Y(czl)}" font-size="12" font-weight="800" fill="#5c6b78" text-anchor="middle">PRIVADO</text>')
    a(f'<text x="{X(cxl)}" y="{Y(czl)+15}" font-size="11" font-weight="700" fill="#5c6b78" text-anchor="middle">{pv["nome"].split(" (")[0]}</text>')
    for k, linha in enumerate(('no jogo: ' + pv['no_jogo']).split('; ')):
        a(f'<text x="{X(cxl)}" y="{Y(czl)+30+k*12}" font-size="9" fill="#5c6b78" text-anchor="middle">{linha}</text>')
for k, ap in P['area_publica'].items():
    x0, z0, x1, z1 = ap['r']
    a(f'<rect x="{X(x0)}" y="{Y(z0)}" width="{(x1-x0)*K}" height="{(z1-z0)*K}" fill="#dff3ff" stroke="#1d6fb8" stroke-width="2"/>')
a(f'<text x="{X(12.4)}" y="{Y(12.0)}" font-size="15" font-weight="800" fill="#0b3a6e" text-anchor="middle">RECEPÇÃO</text>')
a(f'<text x="{X(21.5)}" y="{Y(13.3)}" font-size="13" font-weight="800" fill="#0b3a6e" text-anchor="middle">CORREDOR (1,9 m)</text>')
# núcleo
a(f'<rect x="{X(9.85)}" y="{Y(14.5)}" width="{(26.17-9.85)*K}" height="{(Z1-14.5)*K}" fill="#e8d9bf" stroke="#7a5530" stroke-width="2"/>')
a(f'<line x1="{X(9.85)}" y1="{Y(14.5)}" x2="{X(26.17)}" y2="{Y(14.5)}" stroke="#8a6a46" stroke-width="7"/>')
for ex0, ex1 in [(11.95, 13.05), (24.6, 25.8)]:
    a(f'<rect x="{X(ex0)}" y="{Y(14.5)}" width="{(ex1-ex0)*K}" height="{1.4*K}" fill="#f4ecdd" stroke="#7a5530"/><text x="{X((ex0+ex1)/2)}" y="{Y(15.4)}" font-size="9" fill="#7a3d00" text-anchor="middle">antecâmara</text>')
a(f'<rect x="{X(13.27)}" y="{Y(14.5)}" width="{(15.25-13.27)*K}" height="{2.2*K}" fill="#2b2b2b"/><text x="{X(14.26)}" y="{Y(15.7)}" font-size="11" fill="#ff8a3d" font-weight="800" text-anchor="middle">ELEV.</text>')
a(f'<rect x="{X(19.4)}" y="{Y(14.5)}" width="{1.8*K}" height="{2.0*K}" fill="#dff3ff" stroke="#1d6fb8" stroke-width="1.5" stroke-dasharray="6 3"/><text x="{X(20.3)}" y="{Y(15.6)}" font-size="9" fill="#0b3a6e" text-anchor="middle">nicho WC</text>')
a(f'<text x="{X(18)}" y="{Y(Z1)-8}" font-size="11" font-weight="800" fill="#7a5530" text-anchor="middle">NÚCLEO (PDF, igual ao 3º andar) · porcelanato "madeira"</text>')
for n, x0, x1, st, f in P['nucleo']:
    a(f'<line x1="{X(x0)}" y1="{Y(14.5)}" x2="{X(max(x1, x0+0.12))}" y2="{Y(14.5)}" stroke="#ff8a3d" stroke-width="9"{"" if st == C else " stroke-dasharray=" + chr(34) + "4 3" + chr(34)}/>')
# frentes
TR = {C: '', E: ' stroke-dasharray="8 4"', D: ' stroke-dasharray="2 4"'}
for fr in P['frentes']:
    eixo, v = fr['eixo'].split(' '); v = float(v.replace(',', '.'))
    cor = '#ff8a3d' if 'porta' in fr['nome'] and ('204' in fr['nome'] or 'Safira' in fr['nome'] or 'fim' in fr['nome']) else ('#55606b' if 'parede' in fr['nome'] else '#2f9be8')
    if eixo == 'x': a(f'<line x1="{X(v)}" y1="{Y(fr["de"])}" x2="{X(v)}" y2="{Y(fr["ate"])}" stroke="{cor}" stroke-width="6"{TR[fr["status"]]}/>')
    else: a(f'<line x1="{X(fr["de"])}" y1="{Y(v)}" x2="{X(fr["ate"])}" y2="{Y(v)}" stroke="{cor}" stroke-width="6"{TR[fr["status"]]}/>')
a(f'<line x1="{X(18.3)}" y1="{Y(9.9)}" x2="{X(18.3)}" y2="{Y(12.6)}" stroke="#55606b" stroke-width="5" stroke-dasharray="8 4"/><text x="{X(18.45)}" y="{Y(11.2)}" font-size="10" fill="#1f2a5a" font-weight="800">parede da marca SANCON</text>')
# portas privadas (trancadas)
for n, x, z, o in [('204', 10.47, 9.9, 'h'), ('Safira', 13.6, 9.9, 'h'), ('Marketing', 9.85, 11.15, 'v'), ('SANCON', 15.0, 12.14, 'v'), ('fim', 26.17, 13.2, 'v')]:
    if o == 'h': a(f'<line x1="{X(x-0.45)}" y1="{Y(z)}" x2="{X(x+0.45)}" y2="{Y(z)}" stroke="#d7262e" stroke-width="10"/>')
    else: a(f'<line x1="{X(x)}" y1="{Y(z-0.42)}" x2="{X(x)}" y2="{Y(z+0.42)}" stroke="#d7262e" stroke-width="10"/>')
    a(f'<text x="{X(x)+(0 if o == "h" else 8)}" y="{Y(z)+(-10 if o == "h" else 4)}" font-size="10" font-weight="700" fill="#a3122a" text-anchor="{"middle" if o == "h" else "start"}">{n} (trancada)</text>')
# pilar e mobiliário
a(f'<circle cx="{X(10.03)}" cy="{Y(11.96)}" r="{0.3*K}" fill="#aaa5bd" stroke="#3a4651" stroke-width="2"/>')
for x, z, w, d, cor, t in [(14.52, 10.5, 0.78, 0.8, '#6d7fca', ''), (14.52, 11.32, 0.78, 0.8, '#6d7fca', 'poltronas'), (11.9, 10.22, 0.85, 0.22, '#1f3c9a', 'banner'), (13.32, 14.28, 0.8, 0.4, '#ffffff', 'lixeiras')]:
    a(f'<rect x="{X(x-w/2)}" y="{Y(z-d/2)}" width="{w*K}" height="{d*K}" rx="4" fill="{cor}" stroke="#4a5a6a"/>')
    if t: a(f'<text x="{X(x)}" y="{Y(z-d/2)-4}" font-size="9" fill="#2a3a4a" text-anchor="middle">{t}</text>')
# câmera do vídeo
import math
cx, cz = 13.8, 13.4
for ang, rot in [(0, '0 s'), (90, '28,6 s'), (174, '41 s')]:
    r = math.radians(ang); dx, dz = -math.cos(r), -math.sin(r)
    a(f'<line x1="{X(cx)}" y1="{Y(cz)}" x2="{X(cx+dx*1.3)}" y2="{Y(cz+dz*1.3)}" stroke="#c2410c" stroke-width="1.8" marker-end="url(#seta)"/><text x="{X(cx+dx*1.5)}" y="{Y(cz+dz*1.5)}" font-size="9" fill="#9a3412" text-anchor="middle">{rot}</text>')
a(f'<circle cx="{X(cx)}" cy="{Y(cz)}" r="4" fill="#c2410c"/><text x="{X(cx)+6}" y="{Y(cz)+14}" font-size="9" fill="#9a3412" font-weight="700">vídeo (giro horário)</text>')
a(f'<line x1="{X(9.0)}" y1="{Y(Z1)+30}" x2="{X(14.0)}" y2="{Y(Z1)+30}" stroke="#0c2c4a" stroke-width="4"/><text x="{X(11.5)}" y="{Y(Z1)+22}" font-size="11" text-anchor="middle" fill="#0c2c4a">5 m</text>')
a(f'<text x="{X(15)}" y="{Y(Z1)+34}" font-size="11" fill="#0c2c4a">+x → ponta do palco · +z ↓ fachada → núcleo · fachada principal fica acima (z 0)</text>')
# legenda
lx, ly = X(X1) + 24, OY + 10
a(f'<g font-size="12" fill="#0c2c4a"><text x="{lx}" y="{ly}" font-size="15" font-weight="800">LEGENDA</text>')
y = ly + 24
for f, t in [('#dff3ff', 'área pública navegável (recepção, corredor, nicho)'), ('url(#hach)', 'privado: não modelado, não navegável'), ('#e8d9bf', 'núcleo (PDF)')]:
    a(f'<rect x="{lx}" y="{y-11}" width="26" height="15" fill="{f}" stroke="#0b3a6e"/><text x="{lx+34}" y="{y+1}">{t}</text>'); y += 22
for d, t in [('', 'contínuo: confirmado'), ('8 4', 'tracejado: estimado'), ('2 4', 'pontilhado: desconhecido')]:
    a(f'<line x1="{lx}" y1="{y-4}" x2="{lx+26}" y2="{y-4}" stroke="#0b3a6e" stroke-width="2"{" stroke-dasharray=" + chr(34) + d + chr(34) if d else ""}/><text x="{lx+34}" y="{y}">{t}</text>'); y += 20
for cor, t in [('#2f9be8', 'vidro (jateado no jogo onde daria para dentro)'), ('#55606b', 'parede'), ('#ff8a3d', 'porta / vão do núcleo'), ('#d7262e', 'porta privada trancada')]:
    a(f'<line x1="{lx}" y1="{y-4}" x2="{lx+26}" y2="{y-4}" stroke="{cor}" stroke-width="7"/><text x="{lx+34}" y="{y}">{t}</text>'); y += 22
y += 10
a(f'<text x="{lx}" y="{y}" font-size="15" font-weight="800">MARCAS LEGÍVEIS</text>'); y += 20
for t in ['SANCON (letreiro, banner, tapete)', 'Pronnus Tecnologia (sala 204)', 'Safira (nome da sala)', 'Marketing (porta do escritório)']:
    a(f'<text x="{lx}" y="{y}">• {t}</text>'); y += 18
y += 8
a(f'<text x="{lx}" y="{y}" font-size="15" font-weight="800">NÃO USAR COMO FATO</text>'); y += 20
for t in P['nao_usar_como_fato']:
    a(f'<text x="{lx}" y="{y}" fill="#7a3d00">• {t}</text>'); y += 18
a('</g></svg>')
svg = f'{OUT}/{NOME}.svg'
open(svg, 'w').write('\n'.join(s))
png = f'{OUT}/{NOME}.png'
if shutil.which('sips'):
    tmp = f'{OUT}/.{NOME}-2x.svg'
    open(tmp, 'w').write('\n'.join(s).replace(f'width="{W}" height="{H}"', f'width="{2*W}" height="{2*H}"', 1))
    subprocess.run(['sips', '-s', 'format', 'png', tmp, '--out', png], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(tmp)
print('gerados:', f'{OUT}/{NOME}.json', svg, png if os.path.exists(png) else '(PNG: rode sips manualmente)')
