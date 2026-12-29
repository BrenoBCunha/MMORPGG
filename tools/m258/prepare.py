"""Blender background. Preserve original GLB streams, normalize the four levels independently."""
import bpy,json,struct,numpy as np
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
out=Path('local-assets/m258')
out.mkdir(exist_ok=True,parents=True)
src=Path('local-assets/pine_trees_pack_lowpoly_game_ready_lods.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src.resolve()))
b=src.read_bytes()
size=struct.unpack_from('<I',b,12)[0]
g=json.loads(b[20:20+size])
data=b[28+size:]
def view(i):
    v=g['bufferViews'][i]
    o=v.get('byteOffset',0)
    return data[o:o+v['byteLength']]
def acc(i):
    a=g['accessors'][i]
    d=dict(SCALAR=1,VEC2=2,VEC3=3,VEC4=4)[a['type']]
    return np.frombuffer(view(a['bufferView']),{5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],a['count']*d,a.get('byteOffset',0)).reshape(-1,d)
def pixels(i):
    file=out/f'map{i}.png'
    file.write_bytes(view(g['images'][i]['bufferView']))
    im=bpy.data.images.load(str(file.resolve()))
    im.colorspace_settings.name='Non-Color'
    a=np.empty(len(im.pixels),'f')
    im.pixels.foreach_get(a)
    file.unlink()
    return a.reshape(im.size[1],im.size[0],4)[::-1]
for i in (4,7,6):
    a=pixels(i)
    channel=a[:,:,3 if i==6 else 0]
    print('map',i,a.shape,np.percentile(channel,[0,10,50,90,100]),(channel>.38).mean(),flush=True)
alpha=a[:,:,3].copy()
print('Blender',len([o for o in bpy.context.scene.objects if o.type=='MESH']))
for o in bpy.context.scene.objects:
    if o.type=='MESH' and o.name.startswith('Pine'):
        assert o.data.uv_layers and len(o.data.loop_triangles)
print('sample',[(m['name'],acc(m['primitives'][0]['attributes']['POSITION']).min(0),acc(m['primitives'][0]['attributes']['POSITION']).max(0)) for m in g['meshes'][1:5]])
# C: direct visibility through cutouts plus hemispherical irradiance in linear vertex colours.
from mathutils.geometry import barycentric_transform
sun=Vector((-24,-18,31)).normalized()
def linear(rgb):
    return ((np.array(rgb)/255+.055)/1.055)**2.4
sky=linear([228,238,252])
ground=linear(list(bytes.fromhex(f'{8877398:06x}')))
warm=linear([255,233,199])
def bake(parts):
    vertices=[]; faces=[]; tex=[]; leaf=[]
    for name,p,n,uv,f,attrs in parts:
        faces.extend((f+len(vertices)).tolist())
        vertices.extend(map(Vector,p))
        tex.extend(Vector((u,v,0)) for u,v in uv)
        leaf.extend(['Clusters' in name]*len(f))
    tree=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
    def visibility(x):
        for _ in range(24):
            hit,_,idx,_=tree.ray_cast(x,sun)
            if hit is None:return 1
            if not leaf[idx]:return 0
            tri=faces[idx]
            uv=barycentric_transform(hit,*(vertices[j] for j in tri),*(tex[j] for j in tri))
            if alpha[int(uv.y%1*2048),int(uv.x%1*2048)]>.38:return 0
            x=hit+sun*.003
        return 1
    for name,p,n,uv,f,attrs in parts:
        amount=(n[:,2:3]+1)*.5
        inc=n@np.array(sun)
        if 'Bark' in name:inc=np.maximum(0,inc)
        else:inc=.25+.75*np.abs(inc)
        shade=np.array([visibility(Vector(v)+sun*.005) for v in p])
        attrs['COLOR_0']=((1.06*(ground+(sky-ground)*amount)+2.94*warm*(shade*inc)[:,None])/np.pi).clip(0,1).astype('<f4')

binary=bytearray()
dst=dict(asset=dict(version='2.0',generator='Pinavia M2.5.8 / LOLIPOP',extras=g['asset']['extras']),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],bufferViews=[],accessors=[],samplers=g['samplers'],textures=[],images=[],materials=[],extensionsUsed=['KHR_materials_specular'])
def append(key,item):
    dst[key].append(item)
    return len(dst[key])-1
def stream(raw):
    binary.extend(bytes(-len(binary)%4))
    i=append('bufferViews',dict(buffer=0,byteOffset=len(binary),byteLength=len(raw)))
    binary.extend(raw)
    return i
def attribute(a):
    size=a.shape[1]
    entry=dict(bufferView=stream(a.tobytes()),count=len(a),type=['','SCALAR','VEC2','VEC3','VEC4'][size],componentType={'f':5126,'I':5125,'H':5123,'L':5125}[a.dtype.char])
    if size==3:entry.update(min=a.min(0).tolist(),max=a.max(0).tolist())
    return append('accessors',entry)
for i in range(1,37):
    im=g['images'][i]
    append('images',dict(mimeType=im['mimeType'],bufferView=stream(view(im['bufferView']))))
    append('textures',dict(source=i-1,sampler=0))
for m in g['materials'][1:-1]:
    for obj in (m,m['pbrMetallicRoughness']):
        for k,v in obj.items():
            if k.endswith('Texture'):v['index']-=1
    append('materials',m)
def yup(v):
    a=v.copy()
    a[:,1]=v[:,2]
    a[:,2]=-v[:,1]
    return a
inventory={}
for tree in g['nodes']:
    if len(tree.get('children',[]))!=4:continue
    key=tree['name']
    inventory[key]=[]
    for child in sorted(tree['children'],key=lambda i:g['nodes'][i]['name'][-1]):
        node=g['nodes'][child]
        lod=int(node['name'][-1])
        parts=[]
        for j in node['children']:
            mesh=g['meshes'][g['nodes'][j]['mesh']]
            prim=mesh['primitives'][0]
            attrs={k:acc(v) for k,v in prim['attributes'].items()}
            assert 'COLOR_0' not in attrs and np.allclose(np.linalg.norm(attrs['NORMAL'],axis=1),1,atol=.005)
            f=acc(prim['indices']).reshape(-1,3)
            parts.append((mesh['name'],attrs['POSITION'],attrs['NORMAL'],attrs['TEXCOORD_0'],f,attrs))
        bark=parts[0][1]
        base=bark[:,2].min()
        if lod==0:
            bottom=bark[bark[:,2]<base+.08]
            center=(bottom.min(0)+bottom.max(0))*.5
        center[2]=base
        height=max(part[1][:,2].max() for part in parts)-base
        bake(parts)
        triangles=0
        for name,p,n,uv,f,attrs in parts:
            attrs['POSITION']=yup((p-center)/height)
            for attr in ['NORMAL','TANGENT']:
                if attr in attrs:attrs[attr]=yup(attrs[attr])
            mat=next(m['primitives'][0]['material'] for m in g['meshes'] if m['name']==name)
            index=attribute(f.reshape(-1,1))
            obj=dict(attributes={k:attribute(v) for k,v in attrs.items()},indices=index,material=mat-1)
            idx=append('meshes',dict(name=name,primitives=[obj]))
            dst['scenes'][0]['nodes'].append(append('nodes',dict(mesh=idx,name=name,extras=dict(pine=key,lod=lod,part='wood' if 'Bark' in name else 'leaf'))))
            triangles+=len(f)
        inventory[key].append(dict(lod=lod,triangles=triangles,height=float(height)))
    print(key,inventory[key],flush=True)
assert len(dst['meshes'])==105
(out/'inventory.json').write_text(json.dumps(inventory,indent=2))
dst['buffers']=[dict(byteLength=len(binary))]
head=json.dumps(dst,separators=(',',':')).encode()
head+=b' '*(-len(head)%4)
with (out/'Pines.glb').open('wb') as file:
    file.write(struct.pack('<4sIII4s',b'glTF',2,28+len(head)+len(binary),len(head),b'JSON'))
    file.write(head)
    file.write(struct.pack('<I4s',len(binary),b'BIN\0'))
    file.write(binary)
