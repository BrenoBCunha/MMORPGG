"""Rebuild a private standalone lab from the exact approved local baseline."""
from pathlib import Path
import base64,hashlib,json
here=Path(__file__).resolve().parent
root=here.parents[1]/'local-assets'
out=root/'m258r'
raw=(root/'m258/Bosque.html').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='d6f3d97367a1086b4ebabf6ff8ef72a80c6194d108f4214756c65babb30ec881'
old=raw.decode()
s=old[:old.index('const lab=(()=>{const files=')]+'/*revision*/'+old[old.index('p(),_(),sb(),async function(){let e=new ob(m)'):]
def patch(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
patch('M2.5.8 · Bosque','M2.5.8 · Revisão')
patch('s=Math.cos(o)*30','s=Math.cos(o)*84')
patch('Math.sin(o)*30','Math.sin(o)*84')
patch('new sh(-1,1,1,-1,.1,100)','new sh(-1,1,1,-1,.1,200)')
patch('a.shadow.mapSize.set(1024,1024)','a.shadow.mapSize.set(2048,2048)')
patch('a.shadow.normalBias=.035,a.shadow.bias=-18e-5','a.shadow.normalBias=.021,a.shadow.bias=-8e-5')
# Output at device resolution. Only the shared scene target defines the projected grid.
a=s.index('let e=F.pixelsPerMeter/')
b=s.index('}else this.#t.setSize',a)
patch(s[a:b],'let d=window.devicePixelRatio;this.canvas.style.imageRendering="auto",this.#t.setSize(Math.round(e*d),Math.round(t*d),!1)')
a=s.index('if(this.#e){let e=this.canvas.width')
patch(s[a:s.index('this.#r.position.copy(u)',a)],'')
patch('let s=e.catalog[t],c=n.height','let s=e.catalog[t]??e.catalog.Timberstone,c=n.height')
patch('if(!underlay&&(t.key===`Timberstone`||(!t.building&&!t.small)))continue;', 'if(!t.small)continue;')
patch('[`Mosswood`,-16,-21]','[`Solar`,-17,-21],[`Feira`,18,-5]')
def uri(path):
    kind='image/png' if path.suffix=='.png' else 'model/gltf-binary'
    return 'data:'+kind+';base64,'+base64.b64encode(path.read_bytes()).decode()
files={'fir':uri(root/'realistic_fir_trees_pack_lods_gameready.glb'),
       'Cottage':[uri(root/'m257/house.glb'),uri(root/'m257/AO2048.png')]}
for key in ('Rustic','Medieval','Manor','Market'):
    files[key]=[uri(out/(key+'.glb')),uri(out/(key+'.png'))]
base=(here.parent/'m258/forest.js').read_text(encoding='utf8')
lab=(here/'revision.js').read_text(encoding='utf-8-sig')
for marker,start,end in [('style','<style>','</style>'),('nav','function configureMap','function change(')]:
    part=base[base.index(start):base.index(end)]
    if marker=='style':part+='</style>'
    else:part=part.replace('const count=+ui.count.value','const count=0')
    lab=lab.replace('/*'+marker+'*/',part)
patch('/*revision*/','const lab=(()=>{const files='+json.dumps(files)+';\n'+lab+'\n})();\n')
(out/'Pinavia-Bosque-M258-Revisao.html').write_bytes(s.encode())
