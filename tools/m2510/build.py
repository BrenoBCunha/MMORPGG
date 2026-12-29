"""Compose the pinned private Bosque revision. No network or model export."""
from pathlib import Path
import json,base64,hashlib,sys,re
here=Path(__file__).resolve().parent
root=here.parents[1]/'local-assets'
out=root/'m2510'
assets=out/'processed'
source=(root/'m259r/Pinavia-M259-Revisao.html').read_bytes()
assert hashlib.sha256(source).hexdigest()=='f74faf998501bcbfabab96a627b4bdd798d36c0f82bad6bd8f67e7168e6e2b68'
head,tail=source.decode().split('const lab=(()=>{const files=')
data,lab=tail.split(';\n// Private standalone')
files=json.loads(data)
for key in ('oak','kit'):del files[key]
files['arch']=[json.loads(p.read_text()) for p in sorted(assets.glob('*.json'))]
assert len(files['arch'])==4
pack=assets/'sprites.js'
prefix='const architecturePNG='
paths=[assets/(m['id']+suffix+'.png') for m in files['arch'] for suffix in
       ['_sun','_contact','_B']+['_'+d+s for d in m['variants'] for s in ('','_depth')]]
if '--extract' in sys.argv:
    data=json.loads(pack.read_text()[len(prefix):])
    for p in paths:
        if p.stem in data:p.write_bytes(base64.b64decode(data[p.stem].split(',')[1]))
    sys.exit()
if all(p.exists() for p in paths):
    images={p.stem:'data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode() for p in paths}
    pack.write_text(prefix+json.dumps(images,separators=(',',':')),encoding='ascii')
    check=json.loads(pack.read_text()[len(prefix):])
    for p in paths:assert base64.b64decode(check[p.stem].split(',')[1])==p.read_bytes()
    if '--compact' in sys.argv:
        for p in paths:p.unlink()
else:assert pack.exists() and not any(p.exists() for p in paths)
def block(s,a,b,swap):
    i=s.index(a)
    return s[:i]+swap+s[s.index(b,i):]
def js(name):return (here/(name+'.js')).read_text(encoding='utf8')+'\n'
# Eliminate old atlas, catalog, shrub generator and all its shadow stamps.
head=re.sub(r'(cb|ub)=`data:[^`]+`',r'\1=null',head)
head=head.replace('t(`atlas.png`)','null').replace('fetch(e(`catalog.json`)).then(e=>e.json())','null')
head=block(head,'function u8(e,t,n)','var f8=t','function u8(e,t,n){return [...t.objects.filter(o=>o.kind===`house`).map(o=>({...o,building:true})),...n.map(o=>({...o}))]}')
head=block(head,'let f=e8(e.atlas.image.width)','let p=e8(64)','')
head=block(head,'for(let t of r){if(!t.small)continue','d.globalAlpha=.95','')
head=head.replace('r(`tower`,17.5,25.5,3.6,3.6,6.5),','')
head=head.replace('for(let[e,t]of c.entries()){o.beginPath()', 'lab.paths=c;for(let[e,t]of c.entries()){o.beginPath()')
lab=lab.replace('catch(n){t?.remove(),e.showUnavailable','catch(n){console.error(n),t?.remove(),e.showUnavailable')
head=head.replace('</head>','<script src="processed/sprites.js"></script></head>').replace('M2.5.9r · Pinávia','M2.5.10r2 · Pinávia')
def terrain(a,b):
    global head
    assert head.count(a)==1,a
    head=head.replace(a,b)
terrain('labContact:lab.contact,','foundation:lab.foundation,aoGain:lab.strength,aoRange:lab.reach,labContact:lab.contact,')
terrain('uniform float labContact,labCast;', 'uniform sampler2D foundation; uniform float labContact,labCast,aoGain,aoRange;')
terrain('float contact=labContact*mix(masks.g,blurred.g,.19);','''float contact=labContact*mix(masks.g,blurred.g,.19);
      float gap=texture2D(foundation,(land-vec2(0.,4.))/64.+.5).r;
      float footing=aoGain*(1.-smoothstep(0.,aoRange,gap));
      float extraAO=max(0.,footing-contact)/max(.23,1.-.77*contact);''')
terrain('reflectedLight.directDiffuse*=1.-canopyWeight', '''reflectedLight.indirectDiffuse*=1.-.54*extraAO;
      reflectedLight.directDiffuse*=1.-.77*extraAO;
      reflectedLight.directDiffuse*=1.-canopyWeight'''.replace('\n','\\n'))
lab=';\n// Private standalone'+lab
lab=block(lab,'const templates=','const panel=document',js('village')+js('corridors'))
lab=block(lab,'function revealMaterial','async function raster','')
lab=block(lab,'<label>Texturas','<label>Grade','''<label>Estruturas<select id="mode"><option value="A">A · Plano</option><option value="B" selected>B · Profundidade</option></select></label>
<label>Cor<select id="grade"><option value="A">A · Referência</option><option value="B" selected>B · Luz</option><option value="C">C · Luz e cor</option></select></label>
<label>Detalhe<select id="res"><option value="64">64 px/m</option><option value="80">80 px/m</option><option value="96">96 px/m</option></select></label>
<label>AO das estruturas<input id="foundation" type="checkbox" checked></label>
<label>Força <span id="strengthText"></span><input id="strength" type="range" min="0" max="100" value="78"></label>
<label>Raio <span id="reachText"></span><input id="reach" type="range" min="12" max="95" value="56"></label>
<label>Ver profundidade<input type="checkbox" id="debugZ"></label>
''')
def change(a,b):
    global lab
    assert lab.count(a)==1,a
    lab=lab.replace(a,b)
change('M259r','M2.5.10r2')
change('Revelar F14','Revelar F14 nas árvores')
change('heroDepth:mask,invSize:pixel','heroDepth:mask,heroCoverage,invSize:pixel')
change('uniform sampler2D rgb,depthRG,heroDepth;', 'uniform sampler2D rgb,depthRG,heroDepth,heroCoverage;')
change('if(avatar<1. && z<avatar)discard;', 'if(avatar<1. && z<avatar && texelFetch(heroCoverage,ivec2(gl_FragCoord.xy),0).a>.5)discard;')
change('r.setRenderTarget(depth);r.render(world,view)', '''visibilityLayers(hero)
    r.setRenderTarget(depth)
    visibilityPass.value=true
    try{r.render(world,view)}finally{visibilityPass.value=false}''')
change('mask.value=depth.depthTexture;', 'heroCoverage.value=depth.texture;mask.value=depth.depthTexture;')
change('Oficina','Casa 04')
change('Feira','Praça')
change('<output>', '''<button id="lookout">Vista da torre</button>
<output>''')
change('<small>L ·','''<details><summary>Exportar PNG · referência A</summary>
<label>Modelo<select id="asset"></select></label>
<label>Camada<select id="layer"><option value="">Cor</option><option value="_depth">Profundidade</option><option value="sun">Sol</option></select></label>
<button id="savePNG">Salvar PNG</button></details>
<small>L ·''')
change('  d8(world,assets,list.filter(t=>t.small),point)','')
change('  for(const [i,t] of all.entries()){\n    const seed','  const place=corridors(),kept=[]\n  for(const [i,t] of all.entries()){\n    const seed')
change('    scratch.position.set(t.x,t.y,t.z)','    if(!place(t))continue\n    kept.push(t)\n    scratch.position.set(t.x,t.y,t.z)')
change('  for(const [,x,z,w,d] of layout){',"""  active=all=kept
  for(const [id,x,z,w,d] of layout){
    if(id!=='Cottage')continue""")
change('  const now=performance.now()','  const now=performance.now();state.renderMS=now-then')
change('  mesh.visible=true;mesh.count','  mesh.frustumCulled=false;mesh.visible=true;mesh.count')
path=out/'Pinavia-M2510-Depth.html'
path.write_bytes((head+'const lab=(()=>{const files='+json.dumps(files,separators=(',',':'))+lab).encode())
inventory={str(p.relative_to(out)):p.stat().st_size for p in [path,pack,*sorted(assets.glob('*.json'))]}
inventory['pngBytes']={k:len(base64.b64decode(v.split(',')[1])) for k,v in json.loads(pack.read_text()[len(prefix):]).items()}
(out/'inventory.json').write_text(json.dumps(inventory,indent=2))
print(path,path.stat().st_size,pack.stat().st_size)
