"""Catalog all source modules and selected local variants. No external dependencies."""
import json,struct
from pathlib import Path
from collections import Counter
root=Path('local-assets')
out=root/'m259'
src=out/'src'
def glb(file):
    with file.open('rb') as f:
        assert f.read(4)==b'glTF'
        f.seek(12)
        size,kind=struct.unpack('<II',f.read(8))
        g=json.loads(f.read(size))
    result=[]
    for node in g['nodes']:
        if 'mesh' not in node:continue
        primitives=g['meshes'][node['mesh']]['primitives']
        acc=g['accessors']
        coords=[acc[p['attributes']['POSITION']] for p in primitives]
        result.append(dict(name=node.get('name'),pivot=node.get('translation',[0,0,0]),
            rotation=node.get('rotation',[0,0,0,1]),axisSize=[round((max(c['max'][i] for c in coords)-min(c['min'][i] for c in coords))*abs(scale),4)
            for i,scale in enumerate(node.get('scale',[1,1,1]))],
            triangles=sum(acc[p['indices']]['count']//3 for p in primitives),
            materials=[g['materials'][p['material']]['name'] for p in primitives],
            uv=all('TEXCOORD_0' in p['attributes'] for p in primitives)))
    return result
def category(name):
    n=name.lower()
    for kind,tokens in [('stairs',['stair','strair']),('chimney',['chimney','fireplace']),('roof',['roof']),
       ('openings',['window','door','archway']),('support',['beam','support','pillar','post']),
       ('walls',['wall']),('foundation',['floor','stone_square'])]:
        if any(t in n for t in tokens):return kind
    return 'decor'
inventory={}
for file in sorted(src.glob('PSX_Modular*/**/*.glb')):
    inventory['Going/'+file.stem]=[category(file.stem),glb(file)]
for name,tri,dims,mats,hidden,uv,collections in json.loads((out/'sources.json').read_text())['3D Retro Medieval Fantasy Kit']['items']:
    inventory['Retro/'+name]=[category(name),dict(triangles=tri,axisSize=dims,materials=mats,uv=uv)]
for pack in ['Going','Retro']:
    print(pack,Counter(val[0] for key,val in inventory.items() if key.startswith(pack)))
(out/'modules.json').write_text(json.dumps(inventory,indent=1))
packs={'LOLIPOP':[root/'realistic_fir_trees_pack_lods_gameready.glb'],
       'Gravy':list(out.glob('gravy*.glb')),'Crow':list(out.glob('crow*.glb')),
       'Zen':list(src.glob('PSX_Forest*/**/TREE_[PS]*.glb')),
       'Modules':[out/(key+'.glb') for key in json.loads((out/'buildings.json').read_text())]}
for k,paths in packs.items():
    print(k,sum(p.stat().st_size for p in paths),[sum(v['triangles'] for v in glb(p)) for p in paths])
for mode in ('ph','lol'):
    for ppm in (64,80):
        print(mode,ppm,sum(p.stat().st_size for p in out.glob(mode+'*_'+str(ppm)+'*.png')))
for n in (64,128,256):
    total=0
    for mat in ['lime','stone','oak','reed','tile','pave']:
        file=out/(mat+str(n)+'.png')
        assert struct.unpack('>II',file.read_bytes()[16:24])==(n,n)
        total+=file.stat().st_size
    print(n,total)
assert all(p.stat().st_size>0 for p in out.glob('Pinavia-M259-*.html'))
