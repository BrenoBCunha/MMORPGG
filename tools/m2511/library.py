"""Survey the supplied library in isolation. No original is saved or exported."""
from pathlib import Path
import bpy,zipfile,json,tempfile,struct,numpy as np
root=Path('local-assets/m2511').resolve()
src=root.parent/'environment/sources'
def load(p,tmp):
    if p.suffix=='.zip':
        with zipfile.ZipFile(p) as z:
            for n in z.namelist():
                assert Path(tmp).resolve() in (Path(tmp)/n).resolve().parents
                z.extract(n,tmp)
                if n.endswith('.blend'):blend=Path(tmp)/n
        bpy.ops.wm.open_mainfile(filepath=str(blend),load_ui=False)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(p))
    bpy.context.view_layer.update()
    return [o for o in bpy.context.scene.objects if o.type=='MESH']
def details(o):
    a=np.empty(3*len(o.data.vertices),'f')
    o.data.vertices.foreach_get('co',a)
    w=np.array(o.matrix_world)
    a=a.reshape(-1,3)@w[:3,:3].T+w[:3,3]
    return dict(name=o.name,tris=len(o.data.loop_triangles),dims=np.ptp(a,axis=0).round(4).tolist(),lo=a.min(0).round(4).tolist(),pivot=list(o.matrix_world.translation),mats=[m.name for m in o.data.materials],uv=len(o.data.uv_layers),visible=not o.hide_render)
def info(b):
    g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
    return dict(asset=g['asset'],materials=len(g.get('materials',[])),textures=len(g.get('images',[])),nodes=len(g['nodes']),bytes=len(b),triangles=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives']))
if __name__=='__main__':
    catalog={}
    for p in sorted(src.glob('*/*')):
        if not p.is_file():continue
        key=p.name.split('.')[0]
        if p.suffix=='.blend':continue
        if p.parent.name=='props':
            with zipfile.ZipFile(p) as z:
                for n in z.namelist():
                    if not n.endswith('.glb'):continue
                    b=z.read(n)
                    model=n.split('_')[-1][:-4]
                    catalog[model]=dict(info(b),path=n,license='CC0 1.0',author='Agent On Air')
                    if model in ['Bench','Anvil','Grindstone','Well','Cart','Wheelbarrow','HayBale','WaterTrough','MarketStall','Firewood','Sack','Bucket','AppleBasket','Fence','BarrelTap']:
                        with tempfile.TemporaryDirectory(dir=root) as tmp:
                            f=Path(tmp)/'prop.glb'
                            f.write_bytes(b)
                            catalog[model]['objects']=[details(o) for o in load(f,tmp)]
            continue
        with tempfile.TemporaryDirectory(dir=root) as tmp:
            obs=load(p,tmp)
            catalog[key]=dict(path=str(p.relative_to(src)),bytes=p.stat().st_size,objects=[details(o) for o in obs],images=[(i.name,list(i.size)) for i in bpy.data.images if i.source=='FILE'])
            if p.suffix=='.glb':catalog[key].update(info(p.read_bytes()))
    (root/'library.json').write_text(json.dumps(catalog,indent=1))
    print('INVENTORY',len(catalog))