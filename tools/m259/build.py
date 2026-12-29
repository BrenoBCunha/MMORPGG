"""Generate the offline comparisons without touching the reviewed lab."""
from pathlib import Path
import json,base64,hashlib,sys
here=Path(__file__).resolve().parent
root=here.parents[1]/'local-assets'
out=root/'m259'
src=out/'src'
raw=(root/'m258r/Pinavia-Bosque-M258-Revisao.html').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='72473c391fb24bdbba23adccee13d483147c44c99cb3eed68a660284233de00d'
s=raw.decode()
marker='const lab=(()=>{const files='
start=s.index(marker)+len(marker)
end=s.index(';\n// Private standalone',start)
tail=s.index('return state\n',end)+len('return state\n')
base=json.loads(s[start:end])
lab=s[end:tail].replace('  update(view)', '  const then=performance.now();update(view);state.updateMillis=performance.now()-then')
def uri(p):
    mime='image/png' if p.suffix=='.png' else 'model/gltf-binary'
    return 'data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode()
def write(name,files,code):
    # Village patches can change the length of the prefix. Locate boundaries again.
    i=s.index(marker)+len(marker)
    j=s.index('return state\n',i)+len('return state\n')
    html=s[:i]+json.dumps(files,separators=(',',':'))+code+s[j:]
    html=html.replace('M2.5.8 · Revisão','M2.5.9 · '+name).replace('Pinávia · Revisão','M259 · '+('Floresta' if name=='Vegetacao' else 'Vila'))
    path=out/('Pinavia-M259-'+name+'.html')
    path.write_bytes(html.encode())
    print(path.name,path.stat().st_size)
def patch(code,a,b):
    assert code.count(a)==1,a
    return code.replace(a,b)
def js(name):
    return (here/(name+'.js')).read_text(encoding='utf-8-sig')
if 'a' in sys.argv or len(sys.argv)==1:
    low={}
    for mode,paths in [('gravy',sorted(out.glob('gravy*.glb'))),('crow',sorted(out.glob('crow*.glb'))),('zen',sorted(src.glob('PSX_Forest*/**/TREE_[PS]*.glb')))]:
        print(mode,len(paths))
        for i,p in enumerate(paths):low[mode+str(i)]=uri(p)
    sprites=json.loads((out/'depth.json').read_text())
    for k,item in sprites.items():
        item.update(color=uri(out/(k+'.png')),z=uri(out/(k+'_depth.png')))
    a=patch(lab,'3D com LOD</option></select></label>','''3D com LOD</option>
<option value="lol">Depth · LOLIPOP</option><option value="ph">Depth · Poly Haven</option>
<option value="gravy">Gravyassets</option><option value="crow">Elegant Crow</option><option value="zen">Zenthrall</option></select></label>
<label>Sprite<select id="source"><option>80</option><option>64</option></select> px/m</label>
<label>Proxy de sombra<input id="proxy" type="checkbox" checked></label>''')
    a=patch(a,'function choose(t){',js('vegetation')+'\nfunction choose(t){')
    a=patch(a,'    plant()','    plant();await prepareAlternatives()')
    a=patch(a,'const level=choose(t)','const mode=ui.mode.value,level=modes[mode]?0:choose(t)')
    a=patch(a,"const key=t.idFir+'/'","const key=modes[mode]?altKey(t,mode):t.idFir+'/'")
    a=patch(a,'of parts.get(key)){','of (alternatives.get(key)||parts.get(key))){\n    if(src.proxy&&(!ui.proxy.checked||!ui.sun.checked))continue')
    a=patch(a,'mesh.castShadow=mesh.receiveShadow=true','mesh.castShadow=!src.card;mesh.receiveShadow=!src.proxy')
    a=patch(a,'function change(){','''function change(){
  const mode=ui.mode.value,cardMode=mode==='lol'||mode==='ph'
  ui.source.disabled=ui.proxy.disabled=!cardMode
  ui.cut.disabled=!!modes[mode]&&!cardMode
  threshold.value=+ui.cut.value
  for(const t of all)t.box=t.cover''')
    write('Vegetacao',dict(base,low=low,sprites=sprites),a)


if 'b' in sys.argv or len(sys.argv)==1:
    files={k:base[k] for k in ['Cottage','fir']}
    files.update({key:uri(out/(key+'.glb')) for key in ('Hall','Hut','Stall','Watch','Workshop')})
    files['tex']={k+str(n):uri(out/(k+str(n)+'.png')) for k in ['lime','oak','stone','pave','tile','reed'] for n in [64,128,256]}
    b=patch(lab,'function plan(map){',js('architecture')+'\nfunction plan(map){')
    b=patch(b,"'Rustic',-7.9,3,10.28,7.22,7.78","'Hut',-7.9,3,6.96,4.97,6.39")
    b=patch(b,"'Medieval',5,-10.3,9.55,7.28,9.73","'Hall',5,-10.3,8.76,6.73,9.36")
    b=patch(b,"'Manor',-17,-21,9.18,8.87,10.63","'Workshop',-17,-20.4,9.15,7.7,7.04")
    b=patch(b,"'Market',18,-4.7,5.74,6.42,4.89","'Stall',18,-4.7,4.8,3.3,4.1")
    b=patch(b,'const small=r<.095||opening',"""const facade=layout.some(([,x,z,w,d])=>{
      const dz=t.z-z-d/2
      return dz>0&&dz<9&&Math.abs(t.x-x-dz)<w*.6
    })
    const small=r<.095||opening||facade""")
    b=patch(b,'<label>Floresta','''<label>Materiais<select id="res"><option>64</option><option selected>128</option><option>256</option></select></label>
<label>Floresta''')
    b=patch(b,'<button id="grove">Bosque</button>','''<button id="hut">Casa</button> <button id="hall">Sobrado</button> <button id="shop">Oficina</button> <button id="watch">Torre</button><br>
<button id="grove">Bosque</button>''')
    b=patch(b,'id="house">Casa','id="house">Timberstone')
    b=patch(b,'for(const h of homes)h.material.aoMapIntensity=.68*ao.value','applyPalette()')
    b=patch(b,b[b.index('    await Promise.all(layout.map'):b.index('    plant()')],"    await Promise.all([loadVillage(load),load(files.fir).then(f=>registerFir(f.scene))])\n")
    b=patch(b,'[-8.6,6.6]','[-7.9,5.36]')
    b=patch(b,'[18,-1.5]','[18,-3.1]')
    b=patch(b,'[3.7,-6.6]','[5,-6.85]')
    b=patch(b,'[-18,-16.6]','[-17,-15.45]')
    s=patch(s,'if(e.kind!==`tower`&&e.kind!==`well`)continue;','if(e.kind!==`well`)continue;')
    s=patch(s,'[`Solar`,-17,-21]','[`Oficina`,-17,-20]')
    write('Arquitetura',files,b)
