"""Validate local GLB payloads and generate the private, linked index."""
import json,struct
from pathlib import Path
from collections import Counter
root=Path('local-assets/m259r')
read=lambda p:json.loads((root/(p+'.json')).read_text())
modules,plan,survey=map(read,['catalog','placements','survey'])
count=Counter(o['id'] for o in plan)
lines=['# Pinávia · M2.5.9r · Biblioteca Meshy AI','',
'Privado. Distribuição pendente. [Biblioteca](Pinavia-M259r-Biblioteca.blend) · [Kit GLB](Kit.glb) · [Inventário original](survey.json) · [Medições](catalog.json) · [Montagem](placements.json).',
'','Origem central na base. Dimensões em metros, largura × profundidade × altura. Uma malha e um material por fonte, com UVMap e imagem original de 2048². Cada linha reúne ilhas espaciais da mesma peça. NM conta arestas não manifold e Deg conta faces de área quase nula. Os números descrevem o estado preservado, sem simplificação.',
'','|GLB|m|Ilhas|Vértices Blender|Triângulos|NM|Deg|Usos|','|---|---|---:|---:|---:|---:|---:|---:|']
assert len(modules)==40
for name,d in modules.items():
 data=(root/'glb'/(name+'.glb')).read_bytes()
 magic,v,n,j=struct.unpack_from('<4sIII',data)
 assert magic==b'glTF' and v==2 and n==len(data)
 g=json.loads(data[20:20+j])
 p,=g['meshes'][0]['primitives']
 assert {'POSITION','NORMAL','TEXCOORD_0'}<=p['attributes'].keys()
 assert 'bufferView' in g['images'][0] and 'uri' not in g['buffers'][0]
 assert g['accessors'][p['indices']]['count']==d['tri']*3,name
 size=' × '.join(f'{k:g}' for k in d['size'])
 lines.append(f"|[{name}](glb/{name}.glb)|{size}|{d['pieces']}|{d['v']}|{d['tri']}|{d['nonmanifold']}|{d['degenerate']}|{count[name]}|")
lines+=['','## Custo da vila','','|Fonte|Triângulos na origem|Instâncias|Triângulos montados|','|---|---:|---:|---:|']
total=0
for src,d in survey.items():
 keys=[k for k in modules if k.startswith(src)]
 assert d['tri']==sum(modules[k]['tri'] for k in keys)
 cost=sum(count[k]*modules[k]['tri'] for k in keys)
 total+=cost
 lines.append(f"|{src}|{d['tri']}|{sum(count[k] for k in keys)}|{cost}|")
print(lines[-10:],total,count['oak'],count['dark'])
lines+=['',f"{total} triângulos Meshy, antes de passes e descarte. Complementos provisórios para C01/C02 ausentes incluem {count['oak']} volumes de madeira e {count['dark']} fundos escuros. Timberstone separada.",
'','A01 tem vãos de 1,10 × 2,18 e 0,90 × 1,00 m. A soleira ocupa cerca de 1 cm na sondagem. B01 mantém painéis de fundo. E01 sobrepõe a moldura. D01 e D02 usam forro auxiliar para limitar frestas. A montagem é exterior.']
(root/'Catalogo.md').write_text('\n'.join(lines)+'\n',encoding='utf8')

