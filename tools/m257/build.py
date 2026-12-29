"""Build a private offline lab against the exact v4 standalone bundle."""
import base64, hashlib, json, struct
from pathlib import Path
here = Path(__file__).resolve().parent
out = here.parents[1] / 'local-assets/m257'
base = (out/'base.html').read_bytes()
assert hashlib.sha256(base).hexdigest() == 'b50dfc97c3179dfbe9e118a17d0262d10aa441c0aab308d0adea8fe3d1382e87'
html = base.decode()
def patch(old, new):
    global html
    assert html.count(old)==1, old
    html=html.replace(old,new)
def data(name, mime):
    return 'data:'+mime+';base64,'+base64.b64encode((out/name).read_bytes()).decode()

glb=(out/'house.glb').read_bytes()
g=json.loads(glb[20:20+struct.unpack_from('<I',glb,12)[0]])
p=g['meshes'][0]['primitives'][0]
assert g['accessors'][p['indices']]['count']==10688*3
assert {'TEXCOORD_0','TEXCOORD_1','NORMAL'} <= set(p['attributes'])
assert len(g['images'])==3 and 'normalTexture' in g['materials'][0]
# Interchange GLB. Keep the browser's copy segmented to decode maps on demand.
from copy import deepcopy
packed=deepcopy(g)
primitive=packed['meshes'][0]['primitives'][0]
binary=bytearray(glb[28+struct.unpack_from('<I',glb,12)[0]:])
def append_map(path):
    raw=(out/path).read_bytes()
    binary.extend(bytes(-len(binary)%4))
    packed['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(raw)))
    binary.extend(raw)
    packed['images'].append(dict(mimeType='image/png',bufferView=len(packed['bufferViews'])-1))
    packed['textures'].append(dict(source=len(packed['images'])-1))
    return dict(index=len(packed['textures'])-1,texCoord=1)

ext='KHR_materials_variants'
packed.setdefault('extensionsUsed',[]).extend([ext,'KHR_materials_unlit'])
variants=[dict(name='A')]
mappings=[dict(material=0,variants=[0])]
for size in [2048,4096]:
    ao=append_map(f'AO{size}.png')
    color=append_map(f'DIFFUSE{size}.png')
    for kind in ['B','C']:
        name=f'{kind} {size}'
        material=deepcopy(g['materials'][0]) if kind=='B' else dict(
            doubleSided=True,extensions={'KHR_materials_unlit':{}},
            pbrMetallicRoughness=dict(baseColorTexture=color,metallicFactor=0))
        material.update(name=name,occlusionTexture=dict(**ao,strength=.68 if kind=='B' else .18))
        mappings.append(dict(material=len(packed['materials']),variants=[len(variants)]))
        variants.append(dict(name=name))
        packed['materials'].append(material)
packed.setdefault('extensions',{})[ext]=dict(variants=variants)
primitive.setdefault('extensions',{})[ext]=dict(mappings=mappings)
packed['buffers'][0]['byteLength']=len(binary)
binary.extend(bytes(-len(binary)%4))
header=json.dumps(packed,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
# Optional interchange export. The browser uses the segmented inputs below.
import sys
if '--exchange' in sys.argv or '--verify-exchange' in sys.argv:
    parts = [struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON'),
             header,struct.pack('<I4s',len(binary),b'BIN\0'),binary]
    path=out/'Timberstone.glb'
    if '--verify-exchange' in sys.argv:
        digest=hashlib.sha256()
        for part in parts:
            digest.update(part)
        print(digest.hexdigest())
    else:
        with path.open('xb') as file:
            for part in parts:
                file.write(part)
    raise SystemExit
assets={'model':data('house.glb','model/gltf-binary')}
for side in (2048,4096):
    for kind in ('AO','DIFFUSE'):
        key=kind+str(side)
        path=key+'.png'
        assert struct.unpack('>II',(out/path).read_bytes()[16:24])==(side,side)
        assets[key]=data(path,'image/png')
patch('<title>Pinávia · Bosque','<title>M2.5.7 · Timberstone')
patch('i8(t,e,n,o.halfSize,l),d8(t,e,l,i)','i8(t,e,n,o.halfSize,l),lab.sprites(t,e,n,o.halfSize,l,i)')
patch('shadeMap:{value:o}', 'shadeMap:lab.shade,labContact:lab.contact,labCast:lab.cast')
patch('uniform sampler2D grassMap','uniform float labContact,labCast; uniform sampler2D grassMap')
patch('castShade=mix(', 'castShade=labCast*mix(')
patch('contact=mix(masks.g','contact=labContact*mix(masks.g')
# Cache the unchanged v4 vegetation mask. Repaint only experimental footprints.
patch('function r8(e,t,n,r){','function r8(e,t,n,r,underlay){')
patch('d.fillRect(0,0,i,i),d.scale(a,a)','d.fillRect(0,0,i,i),underlay&&d.drawImage(underlay,0,0),d.scale(a,a)')
patch('for(let t of r){let n=e.catalog[t.key];if(t.building)','for(let t of r){if(!underlay&&t.key===`Timberstone`)continue;let n=e.catalog[t.key];if(t.building)')
patch('d.save(),d.translate(t.x,t.z),d.transform','if(t.model)continue;d.save(),d.translate(t.x,t.z),d.transform')
patch('let c=new X(new sp(2*r,2*r),s);c.rotation','lab.shade.value=o;let c=new X(new sp(2*r,2*r),s);c.rotation')
patch('this.#t.render(this.#n,this.#r)}};_();var E6','lab.draw(this.#t,this.#n,this.#r,this.#a,this.#f.model)}};_();var E6')
patch('let i=new nb(n),a=i.snapshot()', 'n.spawn=lab.start;let i=new nb(n),a=i.snapshot()')
patch('w(),e.updateZoom(d),C();function T','lab.init(n,(nav,spawn)=>{i=new nb({navigation:nav,spawn}),o=a=i.snapshot(),w()},z=>m(Math.round((z-d)/u)));w(),e.updateZoom(d),C();function T')
mark='p(),_(),sb(),async function(){let e=new ob(m)'
patch(mark,'y8();const lab=(()=>{const files='+json.dumps(assets)+';\n'+(here/'lab.js').read_text(encoding='utf8')+'\n})();\n'+mark)
(out/'Timberstone.html').write_text(html,encoding='utf8')
