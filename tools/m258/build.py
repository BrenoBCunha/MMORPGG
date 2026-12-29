"""Pinavia M2.5.8. Use the previous standalone lab without modifying it."""
import base64, json, re
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]/'local-assets'
out=root/'m258'
old=(root/'m257/Timberstone.html').read_text(encoding='utf8')
start=old.index('const lab=(()=>{const files=')
end=old.index('p(),_(),sb(),async function(){let e=new ob(m)',start)
s=old[:start]+'/*grove*/'+old[end:]
def patch(a,b):
    global s
    assert s.count(a)==1,a
    s=s.replace(a,b)
patch('M2.5.7 · Timberstone','M2.5.8 · Bosque')
patch('function c8(e=`inicio`){','function c8(e=`inicio`){lab.plan(F);')
patch('if(!underlay&&t.key===`Timberstone`)continue;', 'if(!underlay&&(t.key===`Timberstone`||(!t.building&&!t.small)))continue;')
patch('[`Mosswood`,-21,-21],[`Timberstone`,19,1]','[`Mosswood`,-16,-21],[`Timberstone`,14,5]')
patch('for(let t of[...e.trees,...e.data.objects.filter(e=>e.kind===`tree`)])','for(let t of lab.mapTrees())')
patch('f.scale(10,10),f.translate(64,64),f.fillStyle=', 'f.scale(10,10),f.translate(64,64);function paint(){p=y(98);f.fillStyle=')
patch('let m=e.spawn,h=null;function g(e,t){','}paint();lab.refreshMap=paint;let m=e.spawn,h=null;function g(e,t){')
def uri(filename,kind='image/png'):
    return 'data:'+kind+';base64,'+base64.b64encode(filename.read_bytes()).decode()
files=dict(pines=uri(out/'Pines.glb','model/gltf-binary'),model=uri(root/'m257/house.glb','model/gltf-binary'),ao=uri(root/'m257/AO2048.png'))
base=(here.parent/'m257/lab.js').read_text(encoding='utf8')
target=base[base.index('function target('):base.index('const pivot=')]
target=target.replace('ppm,width','ppm,width,height').replace('h=16*ppm','h=height*ppm')
lab=(here/'forest.js').read_text(encoding='utf8').replace('/*shared*/',target)
patch('/*grove*/','const lab=(()=>{const files='+json.dumps(files)+';\n'+lab+'\n})();\n')
(out/'Bosque.html').write_text(s,encoding='utf8')
