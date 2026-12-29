"""Pin the two private labs and embed only the M259r dependencies."""
import base64,hashlib,json
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]/'local-assets'
out=root/'m259r'
marker='const lab=(()=>{const files='
def read(name,sha):
    raw=(root/'m259'/('Pinavia-M259-'+name+'.html')).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==sha
    html=raw.decode()
    i=html.index(marker)+len(marker)
    j=html.index(';\n// Private standalone',i)
    k=html.index('return state\n',j)+len('return state\n')
    return html[:i],json.loads(html[i:j]),html[j:k],html[k:]
def uri(p):
    return 'data:'+('image/png' if p.suffix=='.png' else 'model/gltf-binary')+';base64,'+base64.b64encode(p.read_bytes()).decode()
def js(name):
    return (here/(name+'.js')).read_text(encoding='utf-8-sig')
head,base,lab,end=read('Arquitetura','74aafedae2b43e3b8f7d2d655e8abc9fa99e4e7d8ad50fca10d4d916292437c8')
_,forest,veg,_=read('Vegetacao','ad2598c975af1230f39def1dd64ac40213167ee5d4dab0c423467e1e2e192968')
sun=json.loads((out/'sun.json').read_text())
for k,m in sun.items():m['image']=uri(out/(k+'-sun.png'))
files=dict(kit=uri(out/'Kit.glb'),oak=base['tex']['oak128'],Cottage=base['Cottage'],sun=sun,
    sprites={k:v for k,v in forest['sprites'].items() if k.endswith('_80')},
    dimensions=json.loads((root/'m258r/results.json').read_text())['summary']['models'])
def change(a,b):
    global lab
    assert lab.count(a)==1,a
    lab=lab.replace(a,b)
def block(a,b,s):
    change(lab[lab.index(a):lab.index(b,lab.index(a))],s+'\n')
def extract(a,b):
    return veg[veg.index(a):veg.index(b,veg.index(a))]
block('const layout=','function plan',js('village'))
block('function registerFir','function plant',extract('async function raster','function shadowProxy')+
      extract('async function card','  const pine=id.')+'  return {geometry:geo,material:mat,card:true}\n}\n'+js('forest'))
block('function choose','let dirty=true','')
block('    const level=choose','    if(!groups.has','    const key=t.key')
change('    counts[level]++','    counts[key.startsWith("lol")?0:1]++')
change('    let mesh=buckets.get(src)',"""    if(src.proxy&&(!ui.sun.checked||ui.tech.value!==(src.solar?'alpha':'tiers')))continue
    let mesh=buckets.get(src)""")
change('mesh.castShadow=mesh.receiveShadow=true','mesh.castShadow=!!src.proxy;mesh.receiveShadow=false')
change('mesh.setMatrixAt(i,t.transform)','mesh.setMatrixAt(i,src.solar?t.solarMatrix:t.transform)')
block('  ui.alpha.textContent','  dirty=true','  mixForest()')
change('load(files.fir).then(f=>registerFir(f.scene))','loadForest()')
change('    plant()','    plant();prepareTrees()')
change('    ui.cut.oninput=change',"    ui.mix.oninput=()=>ui.ratio.textContent=ui.mix.value+' / '+(100-ui.mix.value)+' %'")
change('  LOD 0 / 1 / 2 com sombras · ${state.lods.join(\' / \')}','  LOLIPOP / Poly Haven · ${state.mix.join(\' / \')}')
change("t=>t.kind==='house'", "t=>t.kind==='house'||t.kind==='tower'")
change('M259 · Vila','Pinávia · M259r')
block('<label>Materiais','<label>Grade','''<label>LOLIPOP / Poly Haven <span id="ratio">80 / 20 %</span></label>
<input id="mix" type="range" min="0" max="100" step="1" value="80" style="width:100%" aria-label="Porcentagem LOLIPOP">
<label>Copas<select id="tech"><option value="alpha" selected>Recorte solar</option><option value="ground">Máscara no chão</option><option value="tiers">Ramos 3D</option></select></label>
<label>Texturas<select id="res"><option>256</option><option>512</option><option>1024</option><option selected>2048</option></select></label>''')
block('<label>Recorte alfa','<label>Zoom','')
change('PBR · AO','AO Timberstone')
change('<button id="grove">','<button id="dense">Mata</button> <button id="grove">')
change('[-8.6,8.9],[-7.9,5.36]','[-6.6,8.7],[-6.4,5.65]')
change('[-17,-15.45]','[-17,-15.26]')
change('[18,-3.1]','[18,-3.07]')
change('const facade=layout.some', 'const facade=Math.hypot(t.x-22,t.z+.9)<4||Math.hypot(t.x-21,t.z-29)<4||layout.some')
head=head.replace('M2.5.9 · Arquitetura','M2.5.9r · Pinávia')
# Apply the solar atlas to the direct component only. Existing cast shadows already
# remove that component, so moving into a house shadow does not double the darkness.
assert head.count('lab.shade.value=o;')==1
head=head.replace('lab.shade.value=o;',"""lab.shade.value=o;const originalLand=s.onBeforeCompile;
s.onBeforeCompile=shader=>{
 originalLand(shader)
 Object.assign(shader.uniforms,{canopyMap:lab.canopy,canopyWeight:lab.weight})
 shader.fragmentShader='uniform sampler2D canopyMap;uniform float canopyWeight;\\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',
 '#include <lights_fragment_end>\\nreflectedLight.directDiffuse*=1.-canopyWeight*texture2D(canopyMap,land/(2.*extent)+.5).r;')
};""")
path=out/'Pinavia-M259-Revisao.html'
path.write_bytes((head+json.dumps(files,separators=(',',':'))+lab+end).encode())
print(path,path.stat().st_size)


