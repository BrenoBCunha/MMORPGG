"""Build the local-only lab from the vetted M2510r2 bundle and the new captures."""
from pathlib import Path
import json,hashlib,base64,zipfile,math,sys,re
here=Path(__file__).resolve().parent
root=here.parents[1]/'local-assets'
prev=root/'m2510'
out=root/'m2511'
assets=out/'processed'
prior=prev/'Pinavia-M2510-Depth.html'
shared=prev/'processed/bosque.js'
tag='<script src="processed/bosque.js"></script>'
prefix='const lab=(()=>{const files='
sharedprefix='const pinaviaBase='
body=prior.read_bytes().decode()
if tag in body:
    body=body.replace(tag,'').replace(prefix+'pinaviaBase',prefix+shared.read_text()[len(sharedprefix):])
assert hashlib.sha256(body.encode()).hexdigest()=='c9aecc93401d35a5b04dcb2d7c9b3383a3be9043cd0dd62451029ede00d53d81'
head,tail=body.split(prefix)
raw,lab=tail.split(';\n// Private standalone')
if not shared.exists() or shared.read_text()!=sharedprefix+raw:
    shared.write_text(sharedprefix+raw,encoding='utf8')
if '--share' in sys.argv:
    # Only move the unchanged embedded data after the new lab has been verified.
    lightweight=body.replace(prefix+raw,prefix+'pinaviaBase').replace('</head>',tag+'</head>')
    assert lightweight.replace(tag,'').replace(prefix+'pinaviaBase',prefix+shared.read_text()[len(sharedprefix):])==body
    tmp=prior.with_suffix('.tmp')
    tmp.write_bytes(lightweight.encode())
    tmp.replace(prior)
    inv=prev/'inventory.json'
    if inv.exists():
        old=json.loads(inv.read_text())
        old[prior.name]=prior.stat().st_size
        old[str(shared.relative_to(prev))]=shared.stat().st_size
        inv.write_text(json.dumps(old,indent=2))
def compact(d):return json.dumps(d,separators=(',',':'))
def uri(data,kind='image/png'):return 'data:'+kind+';base64,'+base64.b64encode(data).decode()
def block(s,a,b,new=''):
    i=s.index(a)
    return s[:i]+new+s[s.index(b,i):]
lab=';\n// Private standalone'+lab
base=json.loads(raw)
buildings=base['arch']
tower=next(m for m in buildings if m['id']=='Torre_de_Vigia')
assert tower['boxes'][1][1]==3.2
tower['boxes'].pop(1)
tower['door']=[-.5,3.12]
new=['Capela','Casa_03','Ferraria','Taverna']
baked=['Well','Stall','Cart','Wood','Bale','Stone','Moss','Stump','Log','Fern','Bush','Herb','Grass']
def metadata(id):return json.loads((assets/(id+'.json')).read_text())
buildings.extend(metadata(id) for id in new)
outdoors={id:metadata(id) for id in baked}
library=json.loads((out/'library.json').read_text())
models={'Bench':.92,'Bucket':.39,'AppleBasket':.38,'Sack':.66,'BarrelTap':.81,'Wheelbarrow':.77,'Anvil':.78}
pack=assets/'village.js'
start='const ambientPNG='
pngs=[assets/(id+suffix+'.png') for id in new+baked for suffix in (['','_depth','_sun','_contact'] if id in new else ['','_depth','_sun'])]
images=json.loads(pack.read_text()[len(start):]) if pack.exists() else {}
images={p.stem:images[p.stem] for p in pngs if p.stem in images}
for p in pngs:
    if p.exists():images[p.stem]=uri(p.read_bytes())
    assert p.stem in images,p
with zipfile.ZipFile(root/'environment/sources/props/Medieval_50_GLB.zip') as z:
    for name,height in models.items():
        record=library[name]
        x,y,h=record['objects'][0]['dims']
        outdoors[name]=dict(id=name,live=True,height=height,xyz=[x*height/h,height,y*height/h],scale=height/h)
        images[name]=uri(z.read(record['path']),'model/gltf-binary')
pack.write_text(start+compact(images),encoding='ascii')
assert json.loads(pack.read_text()[len(start):])==images
if '--extract' in sys.argv:
    for p in pngs:
        if not p.exists():p.write_bytes(base64.b64decode(images[p.stem].split(',')[1]))
if '--compact' in sys.argv:
    for p in pngs:
        if p.exists() and base64.b64decode(images[p.stem].split(',')[1])==p.read_bytes():p.unlink()
access=[dict(id=m['id'],button=b,x=round(m['x']+m['door'][0],3),z=round(m['z']+m['door'][1],3)) for m,b in zip(buildings,['hut','hall','shop','watch','chapel','home3','smith','inn'])]
access.extend([dict(id='Cottage',x=14.1,z=8.25),dict(id='Casa_02_side',x=8.6,z=-7.1),dict(id='Casa_03_side',x=-7,z=16.75)])
items=[]
def place(id,x,z,s=1,yaw=0):
    w,h,d=outdoors[id]['xyz']
    a=math.radians(yaw)
    width=s*(w*abs(math.cos(a))+d*abs(math.sin(a)))
    depth=s*(d*abs(math.cos(a))+w*abs(math.sin(a)))
    items.append(dict(id=id,x=x,z=z,s=s,yaw=a,width=round(width,3),depth=round(depth,3),height=h*s))
place('Well',-5.35,-4.95)
place('Bucket',-4,-4.72)
place('Stall',21,-2.45)
place('Sack',22.99,-2.25)
place('AppleBasket',19.15,-2.2)
place('BarrelTap',-3.9,3.6)
place('BarrelTap',9.83,-4.7,.95)
place('BarrelTap',-3.45,35.04,1.05,90)
place('Bench',-5.12,35.02)
place('Bench',-27,3.25,1,90)
place('Anvil',23.62,-11.1)
place('Wheelbarrow',-20.25,3.65,1,25)
place('Wood',-12.98,3.85,.82)
place('Wood',-16.7,17.45,.85)
place('Wood',-14,-15.4,.84)
place('Cart',21.8,-6.45,.93)
place('Bale',-15,2.8)
place('Bale',-16.15,3,.9)
place('Bale',-15.9,24)
place('Bale',-14.7,24.15,.92)
place('Bale',22.79,4.4,.85)
place('Wheelbarrow',-17.65,25,.95,-35)
place('Sack',-18,2.75)
place('Log',-36,-17)
place('Log',-31,15)
place('Log',14,36,.83)
place('Stump',-37.4,-15.8)
place('Stump',-32,16)
place('Stump',13.8,34.8)
place('Moss',26,18)
place('Stone',-28,-20)
place('Moss',33,-2)
data=dict(arch=buildings,outdoors=outdoors,access=access,items=items)
(out/'placements.json').write_text(json.dumps(data,indent=1))
head=head.replace('<script src="processed/sprites.js"></script>', '<script src="../m2510/processed/bosque.js"></script><script src="../m2510/processed/sprites.js"></script><script src="processed/village.js"></script>')
head=head.replace('M2.5.10r2 · Pinávia','M2.5.11 · Pinávia')
head=head.replace('(land-vec2(0.,4.))/64.', '(land-vec2(0.,4.))/vec2(80.,72.)')
# Remove legacy untextured rocks, solid limit blocks, crop meshes, well and barrels.
head=block(head,'<!-- Free Pack - Rocks Stylized.', 'Three.js','<!-- ')
head=block(head,'new n3().loadAsync(e(`rocks.glb`))','function e8(e)','null,null]);return{grass:r,earth:i,stone:a,wood:o,wall:s,roof:c}}')
head=re.sub(r'gb=`data:model/gltf-binary;[^`]+`','gb=null',head)
head=head.replace('"../../../local-assets/bosque/rocks.glb":gb,','').replace('||e.kind===`limit`','')
head=head.replace('o=e=>t.rocks[e%t.rocks.length].clone(),','')
head=block(head,'if(l!==`fence`&&l||f(n,r,i,s)','let p=n.bridge','if(l===`fence`||!l)f(n,r,i,s)}')
head=block(head,'for(let e=0;e<560;e++){e%70','let _={value:0},v=new X','l();')
head=head.replace('r(`well`,-5.35,-4.95,1.85,1.85,2.7),','lab.items.forEach((q,i)=>n.push({...q,kind:q.id==="Well"?"well":"prop",id:"prop-"+i})),')
head=head.replace('F.barrels.forEach(e=>r(`barrel`,e[0],e[1],.65,.65,.86)),','')
head=head.replace('[`fence`,`well`,`limit`,`barrel`,`tower`]','[`fence`]')
head=head.replace('[`house`,`tower`,`well`]','[`house`,`tower`,`well`,`prop`]')
village=(here/'village.js').read_text(encoding='utf8')
enrich=lab[lab.index('vec3 enrich'):lab.index('void main()',lab.index('vec3 enrich'))].replace('boost=.18','boost=saturation')
lab=block(lab,'const buildings=','// Distances in metres',village.replace('// ENRICH',enrich)+'\n')
lab=block(lab,'  const entries=buildings.map','  const bin=', '  const entries=files.access.map(e=>[e.x,e.z])\n')
lab=block(lab,'<label>Cor<select','<label>Detalhe', '<label>Saturação C <span id="chromaText"></span><input id="chroma" type="range" min="0" max="36" value="22"></label>\n')
lab=lab.replace('M2.5.10r2','M2.5.11').replace('value="78"','value="100"').replace('value="56"','value="95"')
lab=lab.replace('value="96">96 px/m</option></select></label>', 'value="96" selected>96 px/m</option></select></label>',1)
lab=block(lab,'<label>Revelar F14','<label>Colisores')
lab=lab.replace('<output>','<button id="chapel">Capela</button> <button id="home3">Casa 03</button> <button id="smith">Ferraria</button> <button id="inn">Taverna</button><output>')
lab=block(lab,'<details><summary>Exportar PNG','<small>L ·')
lab=lab.replace('</small>`','<br>Medieval 50 · Agent On Air · CC0<br><a style="color:#dfc99a" href="https://sketchfab.com/3d-models/modular-wooden-carts-af74acbb85754446a5637fe323810876">Modular Wooden Carts</a> · Dominik Biały · CC BY 4.0 · escala e projeção adaptadas</small>`')
lab=lab.replace("t.kind==='house'||t.kind==='tower'","['house','tower','prop','well','fence'].includes(t.kind)")
# Natural occlusion only. Remove the old coverage target and the reveal branch.
lab=block(lab,'const mask={','async function raster','const ao={value:1}\n')
lab=block(lab,'heroDepth:mask,','cut:threshold')
lab=block(lab,'uniform sampler2D rgb,depthRG,heroDepth,heroCoverage;', 'uniform float cut;', 'uniform sampler2D rgb,depthRG;\n      ')
lab=block(lab,'        if(revealF14){','        gl_FragDepth=z;')
lab=block(lab,'  if(!depth)depth=new Target','  r.setRenderTarget(grid?rt:null)')
lab=lab.replace('  enabled.value=ui.reveal.checked','').replace('    plant();prepareTrees()','    plant();prepareTrees();await placeEnvironment(load)')
lab=block(lab,'    hero.traverse(o=>o.layers.enable(2))','    window.addEventListener')
lab=lab.replace('  limit.copy(cam.position);priorZoom','  updateDetails(cam)\n  limit.copy(cam.position);priorZoom')
lab=lab.replace('state.depth=depth;','').replace('let rt,depth,ortho','let rt,ortho')

assert all(t not in head+lab for t in ('rocks.glb','revealF14','blades:[]','heroDepth','rockMap:'))
path=out/'Pinavia-M2511-Ambientacao.html'
path.write_bytes((head+prefix+'{...pinaviaBase,...'+compact(data)+'}'+lab).encode())
inventory={str(p.relative_to(root)):p.stat().st_size for p in [path,pack,shared,prev/'processed/sprites.js',*sorted(assets.glob('*.json')),out/'library.json',out/'placements.json',*(out/(id+'.json') for id in new)]}
(out/'inventory.json').write_text(json.dumps(dict(files=inventory,embedded={k:len(base64.b64decode(v.split(',')[1])) for k,v in images.items()}),indent=1))
print(path,path.stat().st_size,pack.stat().st_size)
